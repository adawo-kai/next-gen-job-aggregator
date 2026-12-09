"""Two-factor authentication: RFC 6238 TOTP (Google Authenticator, 1Password, Aegis...) + one-time backup codes.

Implemented on the stdlib (hmac/base64) so the math is visible and testable; segno only draws the QR code.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import io
import secrets
import struct
import time
from datetime import UTC, datetime, timedelta
from urllib.parse import quote, urlencode

import jwt

from app.config import get_settings

STEP = 30          # seconds per code
DIGITS = 6
WINDOW = 1         # accept the previous/next code too: phone clocks drift
CHALLENGE_TTL = timedelta(minutes=5)
BACKUP_CODES = 10


def new_secret() -> str:
    """160-bit secret, base32 without padding (what authenticator apps expect)."""
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def _code_at(secret: str, counter: int) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8), casefold=True)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return str(value % 10**DIGITS).zfill(DIGITS)


def current_code(secret: str, at: float | None = None) -> str:
    return _code_at(secret, int((at if at is not None else time.time()) // STEP))


def verify_code(secret: str, code: str, last_step: int | None = None, at: float | None = None) -> int | None:
    """Returns the matched time step, or None. A step <= last_step is rejected: a code works only once."""
    code = "".join(ch for ch in code if ch.isdigit())
    if len(code) != DIGITS:
        return None
    now = int((at if at is not None else time.time()) // STEP)
    for step in range(now - WINDOW, now + WINDOW + 1):
        if last_step is not None and step <= last_step:
            continue
        if hmac.compare_digest(_code_at(secret, step), code):
            return step
    return None


def provisioning_uri(secret: str, account: str) -> str:
    issuer = get_settings().totp_issuer
    params = urlencode({"secret": secret, "issuer": issuer, "algorithm": "SHA1", "digits": DIGITS, "period": STEP})
    return f"otpauth://totp/{quote(issuer)}:{quote(account)}?{params}"


def qr_data_uri(text: str) -> str:
    import segno

    buf = io.BytesIO()
    segno.make(text, error="m").save(buf, kind="svg", scale=6, border=2, dark="#000", light="#fff", xmldecl=False)
    return "data:image/svg+xml;base64," + base64.b64encode(buf.getvalue()).decode()


# ------------------------------------------------------------------ backup codes
def _norm_backup(code: str) -> str:
    return "".join(ch for ch in code.lower() if ch.isalnum())


def hash_backup(code: str) -> str:
    return hashlib.sha256(_norm_backup(code).encode()).hexdigest()


def new_backup_codes() -> tuple[list[str], list[str]]:
    """(codes shown to the user once, their hashes for the database). Format: xxxx-xxxx."""
    alphabet = "abcdefghjkmnpqrstuvwxyz23456789"  # no 0/o/1/l/i
    plain = ["".join(secrets.choice(alphabet) for _ in range(4)) + "-" + "".join(secrets.choice(alphabet) for _ in range(4))
             for _ in range(BACKUP_CODES)]
    return plain, [hash_backup(c) for c in plain]


def use_backup_code(hashes: list[str], code: str) -> list[str] | None:
    """Returns the remaining hashes if the code matched (it is consumed), else None."""
    h = hash_backup(code)
    if len(_norm_backup(code)) != 8:
        return None
    for i, stored in enumerate(hashes):
        if hmac.compare_digest(stored, h):
            return hashes[:i] + hashes[i + 1:]
    return None


# ------------------------------------------------------------------ login challenge
def issue_challenge(user_id: int, token_version: int) -> str:
    """Short-lived proof that the password step passed; exchanged for tokens at /auth/2fa/verify."""
    now = datetime.now(UTC)
    payload = {"sub": str(user_id), "type": "2fa", "tv": token_version, "jti": secrets.token_hex(8),
               "iat": now, "exp": now + CHALLENGE_TTL}
    return jwt.encode(payload, get_settings().jwt_secret, algorithm="HS256")


def read_challenge(token: str) -> dict | None:
    try:
        data = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    return data if data.get("type") == "2fa" else None
