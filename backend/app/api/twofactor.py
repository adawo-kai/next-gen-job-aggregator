"""Two-factor authentication (TOTP): setup with a QR code, enable, disable, backup codes, and the login second step.

Login flow with 2FA on:  POST /auth/login -> {two_factor_required, challenge_token}
                         POST /auth/2fa/verify {challenge_token, code} -> tokens
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import TG_EMAIL_DOMAIN, TokensOut, _rate_limit
from app.db import get_session
from app.deps import get_redis
from app.models import User
from app.observability import log
from app.security import current_user, issue_tokens, verify_password
from app import totp

router = APIRouter(prefix="/auth/2fa", tags=["2fa"])
MAX_CHALLENGE_ATTEMPTS = 5


class CodeIn(BaseModel):
    code: str = Field(min_length=6, max_length=16)


class DisableIn(CodeIn):
    password: str = Field(min_length=1, max_length=128)


class VerifyIn(CodeIn):
    challenge_token: str = Field(min_length=20, max_length=2000)


def _check_code(user: User, code: str, allow_backup: bool = False) -> bool:
    """TOTP code (each one usable once) or, where allowed, a one-time backup code."""
    if user.totp_secret:
        step = totp.verify_code(user.totp_secret, code, user.totp_last_step)
        if step is not None:
            user.totp_last_step = step
            return True
    if allow_backup and user.totp_backup_codes:
        rest = totp.use_backup_code(list(user.totp_backup_codes), code)
        if rest is not None:
            user.totp_backup_codes = rest
            return True
    return False


@router.post("/setup", summary="Start 2FA setup: new secret + QR code for an authenticator app")
async def setup(user: User = Depends(current_user), session: AsyncSession = Depends(get_session)):
    if user.email.endswith(TG_EMAIL_DOMAIN):
        raise HTTPException(400, "Аккаунт Telegram защищён самим Telegram — 2FA для него не нужна")
    if user.totp_enabled:
        raise HTTPException(409, "2FA уже включена")
    user.totp_secret = totp.new_secret()
    user.totp_last_step = None
    await session.commit()
    uri = totp.provisioning_uri(user.totp_secret, user.email)
    return {"secret": user.totp_secret, "otpauth_uri": uri, "qr": totp.qr_data_uri(uri)}


@router.post("/enable", summary="Confirm setup with the first code; returns one-time backup codes (shown once)")
async def enable(body: CodeIn, request: Request, user: User = Depends(current_user),
                 session: AsyncSession = Depends(get_session)):
    await _rate_limit(request, "2fa-enable", limit=10, window=300)
    if user.totp_enabled:
        raise HTTPException(409, "2FA уже включена")
    if not user.totp_secret:
        raise HTTPException(400, "Сначала начните настройку 2FA")
    if not _check_code(user, body.code):
        raise HTTPException(400, "Неверный код — проверьте время на телефоне и попробуйте следующий")
    plain, hashes = totp.new_backup_codes()
    user.totp_enabled = True
    user.totp_backup_codes = hashes
    await session.commit()
    log.info("2fa_enabled", user_id=user.id)
    return {"enabled": True, "backup_codes": plain}


@router.post("/disable", summary="Turn 2FA off (needs the password and a current code or a backup code)")
async def disable(body: DisableIn, request: Request, user: User = Depends(current_user),
                  session: AsyncSession = Depends(get_session)):
    await _rate_limit(request, "2fa-disable", limit=10, window=300)
    if not user.totp_enabled:
        raise HTTPException(400, "2FA и так выключена")
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(400, "Неверный пароль")
    if not _check_code(user, body.code, allow_backup=True):
        raise HTTPException(400, "Неверный код")
    user.totp_enabled = False
    user.totp_secret = None
    user.totp_last_step = None
    user.totp_backup_codes = []
    await session.commit()
    log.info("2fa_disabled", user_id=user.id)
    return {"enabled": False}


@router.post("/backup-codes", summary="Replace backup codes with a new set (needs a current code)")
async def regenerate_backup(body: CodeIn, request: Request, user: User = Depends(current_user),
                            session: AsyncSession = Depends(get_session)):
    await _rate_limit(request, "2fa-backup", limit=10, window=300)
    if not user.totp_enabled:
        raise HTTPException(400, "2FA выключена")
    if not _check_code(user, body.code):
        raise HTTPException(400, "Неверный код")
    plain, hashes = totp.new_backup_codes()
    user.totp_backup_codes = hashes
    await session.commit()
    return {"backup_codes": plain}


async def _spend_challenge(jti: str) -> bool:
    """Marks the challenge as used; False if it was already used (a stolen challenge cannot sign in twice)."""
    try:
        return bool(await get_redis().set(f"2fa:used:{jti}", "1", nx=True, ex=int(totp.CHALLENGE_TTL.total_seconds())))
    except Exception:
        return True  # Redis down: TOTP replay protection (totp_last_step) still holds


async def _too_many_attempts(jti: str) -> bool:
    """Per-challenge attempt counter: 6 digits must not be brute-forced within the 5-minute challenge."""
    try:
        r = get_redis()
        k = f"2fa:attempts:{jti}"
        n = await r.incr(k)
        if n == 1:
            await r.expire(k, int(totp.CHALLENGE_TTL.total_seconds()))
        return n > MAX_CHALLENGE_ATTEMPTS
    except Exception:
        return False  # the IP limiter below still applies


@router.post("/verify", response_model=TokensOut, summary="Second login step: exchange the challenge + a code for tokens")
async def verify(body: VerifyIn, request: Request, session: AsyncSession = Depends(get_session)):
    await _rate_limit(request, "2fa-verify", limit=10, window=300)
    data = totp.read_challenge(body.challenge_token)
    if data is None:
        raise HTTPException(401, "Время на ввод кода вышло — войдите заново")
    user = await session.get(User, int(data["sub"]))
    if user is None or not user.totp_enabled or int(data.get("tv", 0)) != (user.token_version or 0):
        raise HTTPException(401, "Время на ввод кода вышло — войдите заново")
    if await _too_many_attempts(data["jti"]):
        raise HTTPException(429, "Слишком много неверных кодов — войдите заново")
    if not _check_code(user, body.code, allow_backup=True):
        await session.commit()
        raise HTTPException(400, "Неверный код")
    if not await _spend_challenge(data["jti"]):
        await session.rollback()
        raise HTTPException(401, "Время на ввод кода вышло — войдите заново")
    if not user.totp_backup_codes:
        log.warning("2fa_backup_codes_exhausted", user_id=user.id)
    return await issue_tokens(session, user)


@router.get("/status", summary="Is 2FA on, and how many backup codes are left")
async def status(user: User = Depends(current_user)):
    return {"enabled": bool(user.totp_enabled), "backup_codes_left": len(user.totp_backup_codes or [])}

