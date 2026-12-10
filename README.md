# Next-Gen Job Aggregator

[![CI](https://github.com/adawo-kai/next-gen-job-aggregator/actions/workflows/ci.yml/badge.svg)](https://github.com/adawo-kai/next-gen-job-aggregator/actions/workflows/ci.yml)

Умный агрегатор IT-вакансий. Он собирает вакансии из hh.ru, Habr Карьеры и Telegram-каналов, **склеивает одну и ту же вакансию с разных площадок в одну карточку**, извлекает стек, грейд, саммари и красные флаги, оценивает «воду», считает **объяснимый Match Score** с профилем кандидата и помечает **«вечные» вакансии**. Есть канбан-трекер откликов и Telegram-бот с уведомлениями.

## Онлайн-версия

**Сайт: https://jobradar-kg.vercel.app** — открывается всегда, ничего устанавливать не нужно.
**API и Swagger (можно вызывать эндпоинты): https://jobradar-kg-api.vercel.app/docs**

Онлайн работает полная версия с настоящим бэкендом и базой данных:

| Часть | Где работает |
|---|---|
| Фронтенд (Next.js) | Vercel, проект `jobradar`, папка `frontend` |
| Бэкенд (FastAPI) | Vercel Python Functions, проект `jobradar-api`, папка `backend`, регион Франкфурт |
| База данных | Neon PostgreSQL 16 (Франкфурт) |
| Сбор вакансий | GitHub Actions по расписанию каждые 3 часа: [`.github/workflows/collect.yml`](.github/workflows/collect.yml) → [`backend/scripts/collect_once.py`](backend/scripts/collect_once.py) |
| Письма (активация, сброс пароля) | Gmail SMTP |

Регистрация с подтверждением почты, вход, 2FA, профиль, трекер и подписки работают по-настоящему: можно зарегистрироваться своей почтой, получить письмо и включить 2FA в профиле.

Каждый пуш в `main` автоматически обновляет и сайт, и API.

## Требования финального проекта: где это в коде

Все ссылки ведут на ветку `main`.

**Документация API (Swagger) онлайн: https://jobradar-kg-api.vercel.app/docs** — все эндпоинты, параметры и схемы; их можно вызывать прямо со страницы (кнопка «Authorize» принимает access-токен после входа).

| № | Требование | Что сделано | Где смотреть |
|---|---|---|---|
| 1 | **JWT-аутентификация + активация через Gmail** | Регистрация и вход по JWT (access + refresh токены с ротацией). После регистрации на почту приходит письмо со ссылкой (Gmail SMTP); пока почта не подтверждена, войти нельзя | [`backend/app/security.py`](backend/app/security.py) — выпуск и проверка JWT; [`backend/app/api/auth.py`](backend/app/api/auth.py#L103) — `POST /auth/register`, `/auth/login`, `/auth/refresh`; [`backend/app/verification.py`](backend/app/verification.py) — токен активации и письмо; [`backend/app/mailer.py`](backend/app/mailer.py) — отправка через Gmail SMTP; [`backend/app/api/account.py`](backend/app/api/account.py#L70) — `POST /auth/email/verify`, `/auth/email/resend`; фронтенд: [`auth-form.tsx`](frontend/src/components/auth/auth-form.tsx), [`verify-email.tsx`](frontend/src/components/auth/verify-email.tsx) |
| 2 | **CRUD API для данных пользователя** | Полный CRUD по трекеру откликов и подпискам, чтение и обновление профиля, выгрузка и удаление аккаунта | [`backend/app/api/tracker.py`](backend/app/api/tracker.py#L74) — `GET / POST / PATCH / DELETE /tracker`; [`backend/app/api/subscriptions.py`](backend/app/api/subscriptions.py#L54) — `GET / POST / PATCH / DELETE /subscriptions`; [`backend/app/api/profile.py`](backend/app/api/profile.py#L34) — `GET / PUT /profile`, загрузка резюме; [`backend/app/api/account.py`](backend/app/api/account.py#L164) — `GET /auth/me/export`, `DELETE /auth/me` |
| 3 | **Docker + деплой на облачную инфраструктуру (IaaS)** | Все сервисы (API, воркеры, бот, PostgreSQL, Redis, фронтенд, мониторинг) запускаются в Docker одной командой. Есть продакшен-конфигурация для виртуальной машины (HTTPS через Caddy, бэкапы) и пошаговая инструкция деплоя на облачный сервер. Онлайн-версия (фронтенд и бэкенд) развёрнута на Vercel с базой Neon PostgreSQL | [`backend/Dockerfile`](backend/Dockerfile), [`frontend/Dockerfile`](frontend/Dockerfile), [`docker-compose.yml`](docker-compose.yml), [`docker-compose.prod.yml`](docker-compose.prod.yml), [`ops/Caddyfile`](ops/Caddyfile), инструкция: [`docs/DEPLOY.md`](docs/DEPLOY.md); CI: [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |
| 4 | **Бэкенд на веб-фреймворке** | Python, **FastAPI** (асинхронный REST API, OpenAPI/Swagger), фоновые задачи на Celery | [`backend/app/main.py`](backend/app/main.py) — приложение; [`backend/app/api/`](backend/app/api) — роуты; [`backend/app/worker.py`](backend/app/worker.py) — Celery; тесты: [`backend/tests/`](backend/tests) |
| 5 | **Фронтенд на современном JS-фреймворке** | **React 19 + Next.js 15** (TypeScript, Tailwind), сайт и Telegram Mini App | [`frontend/src/app/`](frontend/src/app) — страницы; [`frontend/src/components/`](frontend/src/components) — компоненты; [`frontend/src/lib/api.ts`](frontend/src/lib/api.ts) — клиент API; [`frontend/src/lib/auth.tsx`](frontend/src/lib/auth.tsx) — хранение токенов и вход |
| 6 | **2FA (двухфакторная аутентификация)** | TOTP (Google Authenticator и аналоги): включение по QR-коду в профиле, 10 одноразовых резервных кодов, вход в два шага, защита от повторного использования кода | [`backend/app/totp.py`](backend/app/totp.py) — алгоритм TOTP (RFC 6238), QR, резервные коды; [`backend/app/api/twofactor.py`](backend/app/api/twofactor.py#L52) — `/auth/2fa/setup`, `/enable`, `/verify`, `/disable`, `/backup-codes`, `/status`; тесты: [`backend/tests/test_totp.py`](backend/tests/test_totp.py); фронтенд: [`two-factor-card.tsx`](frontend/src/components/profile/two-factor-card.tsx) |
| 7 | **База данных** | **PostgreSQL 16** через SQLAlchemy (async), миграции Alembic. Пользователи, токены, трекер, подписки, вакансии | [`backend/app/models.py`](backend/app/models.py#L181) — модель `User` и остальные таблицы; [`backend/app/db.py`](backend/app/db.py) — подключение; [`backend/migrations/versions/`](backend/migrations/versions) — миграции (в т.ч. [`0005_email_verify_2fa.py`](backend/migrations/versions/0005_email_verify_2fa.py)); сервис `postgres` в [`docker-compose.yml`](docker-compose.yml) |

## Локальный запуск (полная версия с бэкендом)

```bash
cp .env.example .env      # всё опционально: без ключей проект работает на demo-данных и rules-движке
docker compose up -d --build
```

| Что | Где |
|---|---|
| Веб-интерфейс | http://localhost:3000 |
| Swagger / OpenAPI | http://localhost:8000/docs |
| Health / Ready / Metrics | `/health`, `/ready`, `/metrics` |
| Grafana (дашборд сбора) | http://localhost:3001 |
| Flower (очереди Celery) | http://localhost:5555 |
| Prometheus | http://localhost:9090 |

## Для пользователей

- **Сайт**: поиск, карточка вакансии с разбором совпадения, трекер, аналитика рынка, профиль с резюме.
- **Telegram Mini App** (`/tg`): то же внутри Telegram, вход без пароля по подписи Telegram (initData), кнопка меню у бота, уведомления с кнопкой «Открыть в приложении».
- **Аккаунт**: сброс пароля по почте, смена пароля, выход со всех устройств, выгрузка своих данных (JSON), удаление аккаунта сразу и навсегда.
- **Документы**: политика конфиденциальности и пользовательское соглашение.
- **SEO**: страницы вакансий рендерятся на сервере с разметкой JobPosting (Google Jobs), динамические OG-картинки, sitemap, robots.
- **Продакшен**: `docker-compose.prod.yml` (HTTPS через Caddy, наружу только 80/443, ночные бэкапы, ограниченные логи), инструкция в `docs/DEPLOY.md`.

## Скриншоты

| Поиск с сортировкой по Match Score | Канбан откликов |
|---|---|
| ![Поиск](docs/screenshots/search.png) | ![Трекер](docs/screenshots/tracker.png) |

| Карточка вакансии: AI-саммари, объяснение match, склейка площадок | Аналитика рынка |
|---|---|
| ![Вакансия](docs/screenshots/vacancy.png) | ![Аналитика](docs/screenshots/analytics.png) |

## Архитектура

```
                 ┌──────────── Celery beat (каждые 20 мин) ────────────┐
                 ▼                       ▼                    ▼
  queue collect.habr      queue collect.telegram     queue collect.hh      ← изоляция: своя очередь
  + circuit breaker        + circuit breaker          + circuit breaker       и свой breaker на источник
                 └───────────────┬───────────────────────────┘
                                 ▼
     raw_vacancies (JSONB) → normalize → DEDUP (3 ступени) → canonical vacancy + vacancy_sources
                                 ▼
          queue pipeline: enrich (LLM | rules) → salary estimate → company trust score
                                 ▼
          queue notify: subscriptions → Telegram карточки [⭐ В избранное] [🙈 Скрыть]; reminders
                                 ▼
     FastAPI (REST, JWT) ← Redis cache (поиск, курсы ЦБ, фильтры) → Next.js UI
```

Сервисы в `docker-compose.yml`: `postgres` (pgvector + pg_trgm), `redis`, `bootstrap` (схема, FTS-триггер, курсы, демо-сид), `api`, `worker-collect`, `worker-pipeline`, `beat`, `bot`, `flower`, `prometheus`, `grafana`, `web`.

## Как закрыто ТЗ и что сверх

| Пункт ТЗ | Реализация | Сверх ТЗ |
|---|---|---|
| Модульные коллекторы | `BaseCollector` + `@register("key")`. Новый источник: один файл | demo-коллектор: проект запускается без сети и ключей |
| hh.ru API | `collectors/hh.py` | с 15.12.2025 hh закрыл API для соискателей и агрегаторов; коллектор готов и включается при `HH_ACCESS_TOKEN` (партнёрский доступ), без токена пропускается |
| Веб-скрапинг | Habr Карьера (`collectors/habr.py`) | **универсальный JSON-LD коллектор** (`collectors/jsonld.py`): любая площадка со schema.org JobPosting подключается подклассом. Уже подключены **DevKG** (Кыргызстан, по sitemap) и **GeekJob** (по страницам списка); только то, что разрешает robots.txt |
| Telegram | веб-превью `t.me/s/<channel>`, без авторизации; 18 проверенных каналов, включая Центральную Азию | эвристики: зарплата, компания, формат, грейд; фильтр постов-статей и рубрик |
| Расписание и очереди | Celery beat + Redis, очередь на каждый источник | circuit breaker в Redis, журнал `collector_runs` |
| Rate limit, UA, retry | `collectors/http.py`: интервал на источник, ротация UA, экспоненциальный backoff с jitter, учёт Retry-After | |
| Дедупликация | 1) точный fingerprint; 2) отбор кандидатов через `pg_trgm`; 3) скоринг: заголовок, текст, навыки, зарплата, город | у каждой склейки сохранены **причина и score**; есть **оценка precision/recall** (см. ниже) |
| LLM-обогащение | Claude через tool use (строгая JSON-схема), Pydantic-валидация, повтор при невалидном ответе | **rules-движок** как фолбэк; кэш по content hash; учёт стоимости; дневной бюджет; версия промпта |
| Стек, грейд, саммари, флаги | `pipeline/enrich.py` | **water score 0–100**, словарь синонимов навыков (k8s → Kubernetes, «постгрес» → PostgreSQL) |
| Match Score | `pipeline/match.py`, веса: навыки, грейд, зарплата, формат, стоп-слова | **объяснение по факторам**, must-have против nice-to-have, **skill gap** («выучи X → +N вакансий») |
| Вечные вакансии | история перепубликаций по ключу компания + заголовок | **trust score компании** |
| JWT | access + refresh | **ротация refresh и детект повторного использования** (отзыв всей сессии), argon2, rate limit на auth |
| Привязка Telegram | одноразовый deep link `t.me/<bot>?start=<token>` | |
| Профиль | зарплата, формат, навыки, стоп-слова, город | загрузка резюме PDF/DOCX/TXT, навыки и грейд извлекаются из текста |
| Поиск | FTS (ru + en + simple, веса A/B/C) плюс триграммный фолбэк | |
| Фильтры | все из ТЗ; конвертация валют по курсу ЦБ | **оценка зарплаты рынка**, если зарплата не указана |
| Сортировка и пагинация | дата, зарплата, match, релевантность; курсор (keyset для даты) | |
| Канбан | Сохранено → Откликнулся → Тестовое → Интервью → Оффер / Отказ | **state machine** переходов, таймлайн событий, **авто-напоминание через 3 дня после отклика** |
| Уведомления | подписка = сохранённый поиск; бот с кнопками | режимы instant и digest, порог min_match, без повторов |
| Наблюдаемость | JSON-логи (structlog), `/health`, `/ready`, `/metrics` | **Grafana с готовым дашбордом**: собрано за час, ошибки по источникам, p95 API |
| Документация | OpenAPI / Swagger | `docs/API_CONTRACT.md`, CI (GitHub Actions) с quality gate по дедупу |
| Схема БД | PostgreSQL, JSONB для сырых ответов | **миграции Alembic**; БД, созданная до миграций, автоматически помечается актуальной |
| Качество данных | | **фильтр релевантности**: продажи и прочие не-IT вакансии с общих досок отсекаются; заголовки-статьи и рубрики каналов не принимаются за вакансии и компании |

## Тесты

109 тестов, **~78% покрытия** (замер в CI, порог 75%):
- unit-тесты: нормализация, словарь навыков, дедуп, rules-движок, match, state machine трекера, парсеры Habr и Telegram на сохранённых реальных ответах, фильтр качества;
- интеграционные тесты API на живых Postgres и Redis: вход из Mini App (подпись initData), сброс/смена пароля, выход со всех устройств, выгрузка и удаление данных, глобальный rate limit, поиск, фильтры, курсор, валюты, склейка, ротация refresh и детект кражи токена, резюме → match → skill gap, трекер и авто-напоминание, подписки, доставка уведомлений в Telegram без дублей, обработчики бота (привязка, кнопки), circuit breaker.

CI-пайплайн: миграции и демо-сид → тесты с порогом покрытия → quality gate дедупа (F1 ≥ 0.9, все «вечные» найдены) → сборка фронта.

## Качество дедупликации

Демо-датасет (`backend/scripts/gen_demo.py`, seed 42) содержит размеченные межплощадочные дубли с перефразированными заголовками и текстами, а также «вечные» вакансии.

```bash
make eval   # docker compose exec api python -m scripts.eval_dedup
```

Результат на 448 публикациях (hh 226, Habr 119, Telegram 103):

| Метрика | Значение |
|---|---|
| Precision склейки (попарно) | **0.924** |
| Recall склейки | **0.943** |
| F1 | **0.933** |
| Публикаций → карточек | 448 → 243 |
| «Вечные» вакансии найдены | **15 из 15**, ложных срабатываний 0 |

Ключевое решение: разные грейды одной компании (Lead и Intern Data Analyst) всегда считаются разными вакансиями. Без этого правила precision была 0.875.

## Демо-аккаунт

После `docker compose up` зарегистрируйтесь в UI или через Swagger: `POST /api/v1/auth/register`. Затем загрузите резюме в профиле: Match Score, skill gap и сортировка «по совпадению» включатся автоматически.

## Полезное

```bash
make test      # все тесты с покрытием (нужен запущенный стек)
make collect   # запустить живой сбор прямо сейчас
make logs
```

LLM: положите `ANTHROPIC_API_KEY` в `.env`, и новые вакансии пойдут через Claude (`LLM_MODEL`, по умолчанию `claude-haiku-5-5`). Без ключа работает детерминированный rules-движок, интерфейс показывает метод обогащения.
