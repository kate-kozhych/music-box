# Musicbox 2.0 — Technology Stack

| Item | Value |
|---|---|
| Status | 0.2 — Proposed (Phase 3). The decision record is ADR‑0002; **this document is the authoritative list.** *Implementation note (2026-12-01):* lockfiles pin the frontend to React 19.1, TypeScript 5.9, Vite 7, React Router 7.6, Redux Toolkit 2.8, React Hook Form 7 + Yup 1, Jest 30 + Testing Library 16 and Storybook 9, with `engines.node` `>=24 <25`. *Update 2026-12-02:* Playwright 1.64 with `@axe-core/playwright` runs the browser suite in `e2e/`; k6 has no scripts; Testcontainers and Mailpit are not used |
| Related | `architecture.md`, `adr/0002-technology-stack.md`, `diploma-alignment.md` §1 |

**Columns.** **Thesis** = named in `Praca dyplomowa.docx` (✅ named, 🔷 named but with a different version or variant, ➕ addition). **Known** = already used by the author before this project. **Version line** = the supported major/minor line to pin in lockfiles at task P4‑01. Exact patch versions are chosen then (**[A]**: the newest patch at that time).

Version and support facts were checked on 2026‑10‑18 **[C]**: Django 5.2 LTS is supported until April 2028. MySQL 8.0 reached end of life in April 2026, and 8.4 LTS is the recommended line. Motor is deprecated in favour of the PyMongo Async API. Formik has had no major release since 2021 and is described as being in maintenance mode.

---

## 1. Backend

| Area | Technology (version line) | Thesis | Known | Used in | Reason | Alternatives rejected |
|---|---|---|---|---|---|---|
| Language | **Python 3.13** | ✅ | ✅ | all services | One runtime for every service (NFR‑077) | 3.14 (too new for the whole dependency set at P4‑01, **[A]**) |
| Core web framework | **Django 5.2 LTS + Django REST Framework 3.16** | ✅ (DRF) | ✅ | Core | Named in the thesis; fast CRUD for the content‑heavy domain (ORM, migrations, admin for debugging); LTS outlasts the thesis | Django 4.2 (no longer supported); FastAPI for Core (more hand‑written CRUD) |
| Background jobs | **Celery 5.x** (worker + beat) | ✅ | ✅ | Core | Outbox relay, lazy catalog refresh, stats rebuild, deletion cleanup | RQ/Dramatiq (not in the thesis) |
| Identity/Notification web framework | **FastAPI** + **Pydantic v2** + **uvicorn/gunicorn** | ✅ (Identity) / ➕ (Notification) | ✅ | Identity, Notification | Named for User Management; async I/O suits a consumer + small API | Plain Python for Notification (would need a hand‑made HTTP layer) |
| Identity persistence | **SQLAlchemy 2.0 (async) + Alembic + asyncpg** | 🔷 (implied by the stack) | ✅ | Identity | Explicit unit of work and repositories fit Clean Architecture | — |
| MongoDB driver | **PyMongo 4.x Async API** | ➕ | ➕ | Notification | Official async driver; Motor is deprecated | Motor (deprecated) |
| RabbitMQ client | **aio‑pika 9.x** (FastAPI services) and **pika** or aio‑pika in a Django management command (Core consumer) | ✅ (RabbitMQ) | ✅ | all | Publisher confirms, quorum queues, robust reconnect | Kombu/Celery for events (mixes job queue and integration events) |
| JWT | **PyJWT 2.x** with `cryptography`, **EdDSA (Ed25519)** | 🔷 (JWT named; shared secret → key pair) | ✅ (PyJWT in Musicbox) | all, via `musicbox-common` | Only Identity can sign; others verify via JWKS | python‑jose (weakly maintained) |
| Password hashing | **argon2‑cffi** (Argon2id) | ➕ | ➕ | Identity | Current OWASP recommendation; allowed by NFR‑030 | bcrypt (acceptable, but older) |
| HTTP client | **httpx** | ➕ | ✅ (tests) | Core (MusicBrainz), Core/Notification (JWKS) | Timeouts, retries via transport, testable with respx | requests (no async) |
| Settings | **pydantic‑settings** (FastAPI services), **django‑environ** or typed settings module (Core) | ✅ | ✅ | all | Fail‑fast typed configuration, loaded at start‑up (not at import time) | — |
| API documentation | **drf‑spectacular** (Core), FastAPI OpenAPI (Identity, Notification) | ✅ | ✅ | all | OpenAPI 3 → generated RTK Query clients | — |

## 2. Data and messaging

| Area | Technology (version line) | Thesis | Known | Owner | Reason |
|---|---|---|---|---|---|
| Relational DB | **PostgreSQL 17** | ✅ | ✅ | Identity | citext, partial unique indexes, `SKIP LOCKED` for the outbox relay |
| Relational DB | **MySQL 8.4 LTS** (InnoDB, utf8mb4) | ✅ (version 🔷) | ✅ | Core | Named in the thesis; CHECK constraints, CTEs, FULLTEXT ngram, `SKIP LOCKED` |
| Document DB | **MongoDB 8.0** (official image, single node) | ✅ | ✅ | Notification | Named in the thesis; notifications are append‑mostly documents. No multi‑document transactions are needed, so there's no replica set |
| Key‑value | **Redis 7.4** (or the Valkey 8 drop‑in) | ✅ | ✅ | shared, partitioned (`architecture.md` §4) | Auth state (JTI deny‑list, per‑user revocation), Celery broker, cache, rate limiter |
| Broker | **RabbitMQ 4.x** (management image) | ✅ | ✅ | shared | Topic exchange, quorum queues with a delivery limit and dead‑lettering |

## 3. Frontend

| Area | Technology | Thesis | Reason / note |
|---|---|---|---|
| Language / framework | **React 19 + TypeScript 5** | ✅ | — |
| Build tool | **Vite** (current major) | ✅ | — |
| State / server cache | **Redux Toolkit + RTK Query**; clients generated with `@rtk-query/codegen-openapi` | ✅ | One API slice per service; typed from OpenAPI |
| Routing | **React Router 7** (library mode) | 🔷 (v6 named) | The v6 API stays compatible; v6 is no longer the current line |
| Forms / validation | **React Hook Form + Yup** (`@hookform/resolvers`) | 🔷 (Formik + Yup named) | Formik is in maintenance mode. Yup is kept. **Fallback:** Formik + React 18.3 if the supervisor wants the literal stack |
| Component‑driven development | **Storybook** (current major) | ✅ | Every shared UI component has stories; a11y addon enabled |
| Unit/component tests | **Jest + React Testing Library** | ✅ | ts‑jest/SWC transform. Vitest is the pre‑approved fallback if the Jest + Vite setup costs > ½ day |
| Styling | **CSS Modules + design tokens (CSS custom properties)** | ➕ **[D]** | No UI kit lock‑in; contrast tokens checked once (NFR‑055). *Alternative:* a headless library (Radix UI) only for complex widgets (dialogs, menus) |
| Runtime for tooling | **Node.js 24 LTS** **[A]** | ➕ | Only for build and test tooling; production SPA files are static |

## 4. Quality, testing and operations

| Area | Technology | Thesis | Used for |
|---|---|---|---|
| Python tests | pytest, pytest‑django, pytest‑asyncio, httpx test clients, respx, factory_boy | ➕ | Unit, integration and API tests (NFR‑020…023) |
| Real dependencies in tests | Compose test services in CI (Postgres, MySQL, Mongo, Redis, RabbitMQ); **Testcontainers** optional locally | ➕ | NFR‑023 |
| E2E + accessibility | **Playwright** + **@axe-core/playwright** | ➕ | NFR‑024, NFR‑051 |
| Load testing | **k6** | ➕ | NFR‑010…015 |
| Lint / format / types | Ruff, mypy (strict for domain/application code), ESLint (+ jsx‑a11y), Prettier, TypeScript strict | ➕ | NFR‑028 |
| Architecture rules | **import‑linter** (per service) | ➕ | NFR‑029 |
| Security | pip‑audit, npm audit, gitleaks, OWASP ZAP baseline | ➕ | NFR‑036…040 |
| Packaging | **Poetry 2** per service; `musicbox-common` as a path dependency | ✅ | Same tool as before; no new learning |
| Containers | Docker Engine ≥ 24 + Compose v2; multi‑stage Dockerfiles (dev/prod targets) | ✅ | NFR‑001…004 |
| Gateway | **Nginx** (stable) | ➕ | Single origin, SPA, `/media`, security headers |
| Optional | Mailpit (email channel), an S3‑compatible adapter (avatars) | 🔷 (AWS SES/S3 named) | Off by default (NFR‑009). *2026‑12‑02:* Mailpit is planned for the target‑scope new‑follower email (not in `compose.yaml` yet); a Python SMTP client (for example `aiosmtplib`) would be a new Notification dependency (`planned-features.md` §1.4). *2026‑12‑03:* Mailpit is no longer planned; the email goes through the **Amazon SES SMTP interface**, optional and off by default, so SES stays optional as in the row below; same SMTP client, no AWS SDK (`planned-features.md` §1.7). *Update (2026‑12‑04):* implemented with the standard library `smtplib` (run in a worker thread), so no new dependency; tests use a hand‑written loopback SMTP stub |
| CI | GitHub Actions (no deployment, no secrets) | ✅ | NFR‑026 |

## 5. Deliberately **not** used (unnecessary complexity for this project)

| Not used | Why not |
|---|---|
| Kubernetes, Helm, service mesh, Traefik/Kong API gateway | One machine, three services; Nginx is enough (NFR‑001) |
| Separate catalog/feed/search microservices | Would turn feed and aggregate joins into distributed queries (ADR‑0001 §3) |
| Event sourcing, CQRS read databases, sagas/orchestrators | Only three seams need eventual consistency; the outbox + idempotent consumers cover them |
| Kafka, schema registry | RabbitMQ is named in the thesis and enough at this scale; JSON Schemas in the repository |
| Elasticsearch/OpenSearch | MySQL FULLTEXT is enough for about 10,000 albums (NFR‑012) |
| GraphQL, WebSockets/SSE | REST is required by the thesis goals; notifications poll every 60 s (PD‑14) |
| OAuth/OIDC provider (Keycloak) | Own JWT issuer is a thesis commitment; an external IdP would hide the implementation |
| Fan‑out‑on‑write feed | Only as an experiment (ADR‑0007) |
| Mandatory AWS (S3, SES) | Conflicts with the local‑run requirement (NFR‑003). *2026‑12‑03:* SES is planned as an **optional** SMTP channel for the new‑follower email, off by default; it stays non‑mandatory |
