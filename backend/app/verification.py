"""E-mail address confirmation: a signed 24h link sent on sign-up; the account stays inactive until it is opened.

The token is a JWT bound to the user id *and* the address, so it dies if the address changes,
and it is single-use because confirming an already confirmed account is refused.
"""

from __future__ import annotations

import html
from datetime import UTC, datetime, timedelta

import jwt

from app.config import get_settings
from app.mailer import send_mail
from app.models import User

VERIFY_TTL = timedelta(hours=24)


def make_token(user: User) -> str:
    now = datetime.now(UTC)
    payload = {"sub": str(user.id), "type": "email_verify", "email": user.email, "iat": now, "exp": now + VERIFY_TTL}
    return jwt.encode(payload, get_settings().jwt_secret, algorithm="HS256")


def read_token(token: str) -> dict | None:
    try:
        data = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    return data if data.get("type") == "email_verify" else None


async def send_already_registered(user: User) -> bool:
    """Someone signed up with an address that already has an account: tell the owner, reveal nothing to the form."""
    base = get_settings().public_url.rstrip("/")
    text = (f"Здравствуйте!\n\nКто-то пытался зарегистрироваться на JobRadar с вашим адресом, но аккаунт уже есть.\n"
            f"Войти: {base}/login\nЗабыли пароль: {base}/forgot-password\n\n"
            f"Если это были не вы — ничего делать не нужно, ваш аккаунт в безопасности.")
    page = (f"<p>Здравствуйте!</p><p>Кто-то пытался зарегистрироваться на JobRadar с вашим адресом, но аккаунт уже есть.</p>"
            f"<p><a href=\"{html.escape(base)}/login\">Войти</a> · <a href=\"{html.escape(base)}/forgot-password\">Забыли пароль?</a></p>"
            f"<p style=\"color:#888\">Если это были не вы — ничего делать не нужно, ваш аккаунт в безопасности.</p>")
    return await send_mail(user.email, "Попытка регистрации — JobRadar", text, page)


async def send_verification(user: User) -> bool:
    link = f"{get_settings().public_url.rstrip('/')}/verify-email?token={make_token(user)}"
    text = (f"Здравствуйте!\n\nВы зарегистрировались на JobRadar. Подтвердите почту, чтобы активировать аккаунт.\n"
            f"Ссылка действует 24 часа:\n{link}\n\nЕсли вы не регистрировались — просто проигнорируйте письмо.")
    page = (f"<p>Здравствуйте!</p><p>Вы зарегистрировались на JobRadar. Подтвердите почту, чтобы активировать аккаунт.</p>"
            f"<p><a href=\"{html.escape(link)}\" style=\"display:inline-block;padding:10px 18px;background:#6d5efc;"
            f"color:#fff;border-radius:8px;text-decoration:none\">Подтвердить email</a></p>"
            f"<p style=\"color:#888\">Ссылка действует 24 часа. Если вы не регистрировались — просто проигнорируйте письмо.</p>")
    return await send_mail(user.email, "Подтвердите email — JobRadar", text, page)
