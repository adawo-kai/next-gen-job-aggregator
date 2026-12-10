# Прогресс (обновлено 28.11.2026)

## Состояние
- `main` проверен, CI зелёный. В него влиты все правки по QA-отчёту: аналитика, фильтры в URL, поиск (транслит, C++/C#), честные зарплаты, жёсткие стоп-слова, чистка Telegram, русские ошибки, пароли 8+, структурированные описания, трекер (undo, подсказки), онбординг, доступность, мобильная главная, подписка из фильтров.
- 128 тестов, dedup F1 0.933.

## 04.12.2026: требования финального проекта
- Подтверждение почты при регистрации: письмо через Gmail SMTP, без подтверждения войти нельзя (миграция 0005, старые аккаунты помечены подтверждёнными).
- 2FA (TOTP, Google Authenticator): настройка по QR в профиле, 10 резервных кодов, вход в два шага, защита от повторного использования кода.
- 150 тестов (+ тесты TOTP по векторам RFC 6238, активации и 2FA).
- Деплой будет на сервере AALAM (решение Илима).
- Аудит безопасности: обновлены уязвимые зависимости (FastAPI 0.165 / Starlette 1.10, aiogram 3.34 / aiohttp 3.14, PyJWT, pypdf, python-multipart, lxml; postcss через overrides), pip-audit и npm audit = 0. Регистрация и вход больше не выдают, есть ли аккаунт (одинаковый ответ, выравнивание по времени). 2FA-challenge одноразовый. Защитные заголовки в Next.js и API. Санитайзер HTML проверен на 17 XSS-векторах.

## 10.12.2026: онлайн-версия на Vercel (для сдачи)
- Сайт: https://jobradar-kg.vercel.app (Vercel-проект `jobradar`, папка `frontend`).
- API: https://jobradar-kg-api.vercel.app, Swagger `/docs` (Vercel-проект `jobradar-api`, папка `backend`, FastAPI на Python Functions, регион fra1).
- База: Neon PostgreSQL (Vercel Marketplace, бесплатный тариф, fra1). Бэкенд берёт прямой адрес `DATABASE_URL_UNPOOLED` (asyncpg + PgBouncer несовместимы) и работает без пула (`DB_NULL_POOL=true`).
- Redis: Upstash не подключён (нужно принять соглашение в браузере). Без Redis код работает (fail-open), но нет лимитов запросов и счётчика попыток 2FA.
- Сбор вакансий: GitHub Actions `collect.yml` каждые 3 часа (`scripts/collect_once.py`), секрет `DATABASE_URL` в репозитории. Порт 5432 Neon из домашней сети закрыт, миграции тоже идут через этот workflow.
- Проверено на живом API: регистрация → письмо (Gmail) → активация → вход → 2FA (включение, вход по коду и резервному коду, отказ на неверный код) → CRUD профиля, трекера, подписок → удаление аккаунта.
- Telegram-бот и уведомления онлайн не работают (на Vercel нет постоянного процесса).

## Дальше по плану
- Подключить Upstash Redis: открыть https://vercel.com/adawo-kais-projects/~/integrations/accept-terms/upstash, затем `vercel integration add upstash/upstash-kv --billing-plan free --meta primaryRegion=fra1` из `backend`, затем `REDIS_URL` = адрес `rediss://` Upstash.
- Деплой на сервер AALAM (Coolify + туннель Cloudflare, поддомен `jobradar.aalam.team`; Алик разрешил при условии «аккуратно и безопасно»). Нужен Tailscale из другой сети: текущая его блокирует.
- После деплоя: Яндекс Метрика, Sentry, Search Console и Вебмастер, `PUBLIC_URL`/`WEBAPP_URL` на настоящий домен, проверка Mini App в Telegram.

## Важно
- SMTP (Gmail `jobradar.nonoreply@gmail.com`, пароль приложения) — только в локальном `.env`, не коммитить.
- Диск C: часто переполняется, собирать на D:.
