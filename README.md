# Music Box

A music-oriented social network: search albums (MusicBrainz), rate and review them, keep a listening diary, post, follow people, and see it all in a unified feed with in-app notifications.

Architecture: three services — **Identity** (FastAPI + PostgreSQL), **Core** (Django/DRF + Celery + MySQL), **Notification** (FastAPI + MongoDB) + an Nginx gateway and a React SPA, connected by RabbitMQ events. Details in [`docs/architecture.md`](docs/architecture.md).

**Status (2026-12-02):** the features in `docs/requirements.md` are implemented except the deferred ones listed in `docs/backlog.md` §5 (user search, artist pages, favourites, comment replies and role changes); email notifications are not implemented and their status is an open author decision. The offline catalog holds 278 real MusicBrainz albums and 110 artists with attribution; no cover images are bundled. Validation so far and known limitations: [`docs/evaluation/acceptance.md`](docs/evaluation/acceptance.md). Performance and propagation targets (NFR-010…015, NFR-081/082) have not been measured.

**To try it:** [`docs/acceptance/startup.md`](docs/acceptance/startup.md) (start, demo accounts, troubleshooting) and [`docs/acceptance/manual-checklist.md`](docs/acceptance/manual-checklist.md).

## Prerequisites

| Tool | Version |
|---|---|
| Docker Engine/Desktop + Compose v2 | ≥ 24 / ≥ 2.23 |
| GNU Make | any recent |
| Python 3 (for `tools/smoke_api.py`) | any ≥ 3.9 |
| Poetry 2 + Python 3.13, Node 24 | only for local lint/IDE work |

No cloud account is needed; the catalog runs offline by default.

## Run it

```bash
cp .env.example .env         # local demo values; every variable is commented
docker compose up --build    # or: make up  (detached)
```

When `docker compose ps` shows everything healthy (about 1–2 minutes on first build):

| URL | What |
|---|---|
| http://localhost:8080/api/v1/auth/docs | Identity Swagger UI (register, login, refresh, logout, account, avatars, admin) |
| http://localhost:8080/api/v1/docs | Core Swagger UI (catalog, ratings, reviews, diary, posts, interactions, feeds and moderation) |
| http://localhost:8080/api/v1/notifications/docs | Notification Swagger UI (inbox, unread count and mark-read) |
| http://localhost:8080/ | the React SPA, built into the gateway image (unknown paths fall back to `index.html` for client-side routing) |

Then run `make seed` for the admin, the catalog and the demo accounts. Demo admin: `admin` / `change-me-Admin-Passw0rd`; demo users `demo_mira` … `demo_oskar` / `Listen-Demo-2026` (local only, from `.env`).

Curl walkthrough: [`docs/api-examples.md`](docs/api-examples.md). Automated walkthrough: `make smoke`.

Stop with `make down`; wipe all data (databases, signing keys) with `make reset`.

## Endpoints in this iteration

| Method | Path (via `:8080`) | Auth | Service |
|---|---|---|---|
| POST | `/api/v1/auth/register` | guest | Identity |
| POST | `/api/v1/auth/login` | guest | Identity |
| POST | `/api/v1/auth/refresh` | refresh cookie + `X-CSRF: 1` | Identity |
| POST | `/api/v1/auth/logout` | `X-CSRF: 1` (+ bearer) | Identity |
| GET / PATCH | `/api/v1/account` | user | Identity |
| PUT / DELETE | `/api/v1/account/avatar` | user | Identity |
| GET | `/media/avatars/{key}` | guest | Gateway |
| GET | `/api/v1/admin/users` | admin | Identity |
| POST | `/api/v1/admin/users/{id}/block`, `/unblock` | admin | Identity |
| GET | `/api/v1/albums?q=` | guest | Core |
| GET | `/api/v1/albums/{id}`, `/api/v1/albums/mbid/{mbid}` | guest | Core |
| GET | `/api/v1/discover/albums` | guest | Core |
| GET | `/api/v1/users/{username}` | guest | Core |
| PUT / DELETE | `/api/v1/users/{username}/follow` | user | Core |
| GET | `/api/v1/users/{username}/followers`, `/following` | guest | Core |
| GET | `/api/v1/notifications`, `/api/v1/notifications/unread-count` | user | Notification |
| POST | `/api/v1/notifications/{id}/read`, `/api/v1/notifications/read-all` | user | Notification |
| GET | `/api/v1/feed` | user | Core |
| GET | `/api/v1/feed/explore` | guest | Core |
| GET / POST / PATCH / DELETE | ratings, reviews, diary, posts and comments (see OpenAPI) | guest reads; authenticated owner writes | Core |
| PUT / DELETE | post/review/comment likes (see OpenAPI) | user | Core |
| POST / GET | content moderation and audit logs (see OpenAPI) | admin | Core |
| POST / DELETE | `/api/v1/account/password`, `/api/v1/account` | user | Identity |
| GET | `/health/live`, `/health/ready` | internal | all services |

## Tests

```bash
make test-docker     # Identity, Core and Notification API/integration suites
make test-notification # Notification API, consumers, broker recovery and readiness checks
make test-common     # shared library unit tests (needs Poetry locally)
make test-fe         # SPA unit and component tests (needs Node locally)
make lint-fe         # ESLint, Prettier check and TypeScript for the SPA
(cd frontend && npm run build && npm run build-storybook)  # production bundle and static Storybook
make contracts-check # committed OpenAPI documents match the code
make smoke           # gateway flow, including catalog, avatars, content, feeds, notifications/read state and account erasure
make test-e2e        # Playwright browser suite against a running, seeded stack (see e2e/README.md)
```

Service tests use dedicated test databases on the real engines (NFR-023) and never touch the demo data.

## Repository layout

```
packages/musicbox-common/   shared library: auth (JWT verify, Redis auth state, RBAC), events, errors, pagination, logging
services/identity/          FastAPI; vertical slices accounts, sessions, avatars, administration; Alembic migrations
services/core/              Django/DRF; apps platform, users (projection), catalog, social (follows), profiles, …
services/notification/      FastAPI; event consumers, user snapshots, FOLLOW/LIKE/COMMENT notifications, read state and cleanup
gateway/                    Nginx routing, security headers, multi-stage build that compiles and serves the SPA
frontend/                   React 19 + TypeScript + Vite SPA; generated RTK Query clients, session handling, screens, Storybook
contracts/                  OpenAPI documents (tools/export_openapi.py) and event JSON Schemas (contracts/events/)
e2e/                        Playwright browser suite with axe checks (B-41)
load/                       placeholder for k6 load profiles (B-42, not implemented)
tools/                      smoke test, contract export, fixture recording, coverage and isolation checks
docs/                       requirements, architecture, ADRs, diagrams, backlog, API examples
```

Each Python project has its own `pyproject.toml` (Poetry 2), so every image gets only its own dependencies; `musicbox-common` is a path dependency. Ruff settings are shared from the root `ruff.toml`; module boundaries are declared per service in `.importlinter`.

## Configuration

All settings come from one root `.env`, prefixed per service: `IDENTITY_*`, `CORE_*`, `NOTIF_*`, `GW_*`, plus `BROKER_*`. `.env` is git-ignored; `.env.example` holds local demo defaults. Services validate their settings at start-up and exit with the name of any missing variable. JWT signing keys are generated by Identity into a Docker volume on first start.

Development mode (autoreload, source mounts, database ports on the host — Postgres 5433, MySQL 3307, Mongo 27018, Redis 6380, RabbitMQ UI 15672):

```bash
make up-dev
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `required variable ... is missing` from Compose | Re-create `.env` from `.env.example` (new variables were added) |
| `seed` exits with code 2 | `IDENTITY_ADMIN_EMAIL` must be a real-looking address (not `*.local`) and the password must meet the policy |
| A new user's profile is 404 in Core for a moment | The projection is filled by an event; it normally arrives in < 1 s. Check `docker compose logs core-consumer` |
| Port 8080 in use | Set `GW_HTTP_PORT` in `.env` |
