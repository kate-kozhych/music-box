# Music Box

A music-oriented social network: search albums (MusicBrainz), rate and review them, keep a listening diary, post, follow people, and see it all in a unified feed with in-app notifications.

Architecture: three services — **Identity** (FastAPI + PostgreSQL), **Core** (Django/DRF + Celery + MySQL), **Notification** (FastAPI + MongoDB) + an Nginx gateway and a React SPA, connected by RabbitMQ events. Details in [`docs/architecture.md`](docs/architecture.md).

**Status (2026-12-02):** the features in `docs/requirements.md` are implemented except the deferred ones listed in `docs/backlog.md` §5 (favourites, comment replies and role changes, among others) and the target-scope features below (implemented 2026-12-04). The offline catalog holds 278 real MusicBrainz albums and 110 artists with attribution; no cover images are bundled. Validation so far and known limitations: [`docs/evaluation/acceptance.md`](docs/evaluation/acceptance.md). Performance and propagation targets (NFR-010…015, NFR-081/082) have not been measured.

**Target-scope features (author decision 2026-12-02, implemented 2026-12-04).** Three features that were deferred or optional became mandatory for the target version; a top-rated ranking was added on 2026-12-04. Design, decisions and status: [`docs/planned-features.md`](docs/planned-features.md) §0. Test runs: [`docs/evaluation/target-scope-2026-12-04.md`](docs/evaluation/target-scope-2026-12-04.md).

| Feature | State |
|---|---|
| User search | Implemented and tested: `/search` has Albums and People tabs; prefix search by username and display name, paginated, linking to the profile; no private data; deleted users never shown, blocked users only to admins (marked) |
| Artist page | Implemented and tested (minimal scope): `/artists/:artistId` lists the artist's Albums and EPs from the local catalog with MusicBrainz attribution; artist names in album credits are links; works offline. Not implemented: live discography browse and genres |
| Top-rated ranking | Implemented and tested: Discover offers Popular (default, unchanged) and Top rated (simple average, rated albums only; one high rating can outrank many) |
| Email on new follower | Implemented and tested with a fake sender and a local SMTP stub: one email to the followed user, sent asynchronously by the Notification service through the **Amazon SES SMTP interface**, only to allowed addresses (others are skipped, never redirected). Each user can turn it off in Settings ("Email me when someone follows me", on by default). **Off by default**; the real SES sandbox demonstration has not been run. In-app notifications unchanged |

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
| GET | `/api/v1/discover/albums?sort=popular\|top_rated` | guest | Core |
| GET | `/api/v1/artists/{id}` | guest | Core |
| GET | `/api/v1/users?q=` | guest | Core |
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

**Email through Amazon SES (optional).** See the section below. With the defaults no SES value is needed and no email is sent.

Development mode (autoreload, source mounts, database ports on the host — Postgres 5433, MySQL 3307, Mongo 27018, Redis 6380, RabbitMQ UI 15672):

```bash
make up-dev
```

The dev override has no frontend container. For hot reload of the SPA, run the Vite dev server on the host (Node 24); it serves on http://localhost:5173 and proxies `/api` and `/media` to the gateway (`frontend/vite.config.ts`):

```bash
cd frontend && npm ci && MUSICBOX_GATEWAY_URL=http://localhost:8080 npm run dev
```


## Email through Amazon SES (optional)

The Notification service can send one email to a user when someone starts following them. It uses the Amazon SES SMTP interface over TLS. It is **off by default** (`NOTIF_EMAIL_ENABLED=false`): then no SES value is read, no email job is created and no SMTP connection is opened. The channel adds no container and no published port; it runs as a background task in the `notification` process and does not affect `/health/ready`.

How it behaves when enabled:

- Only addresses in `NOTIF_EMAIL_ALLOWED_RECIPIENTS` receive mail. Everyone else is skipped (`recipient_not_allowed`); nothing is redirected. In-app notifications are unchanged for everyone.
- A user who turned off "Email me when someone follows me" in Settings is skipped (`recipient_opted_out`), also for a job that was queued before the change. A message SES has already accepted cannot be taken back.
- One job per follower/followed pair (`email_jobs` in MongoDB). Unfollow and follow again sends nothing new. Transient errors (connection, timeout, SMTP 4xx) are retried after 1, 5, 15 and 60 minutes, at most 5 attempts; SMTP 5xx fails at once.
- `sent` means SES **accepted** the message (`250 Ok`; a message id in the reply, if there is one, is stored as `provider_message_id`), not that it reached the mailbox. If the process stops after SES accepted a message and before the job is marked `sent`, the message is sent again after the 2-minute lease: delivery is at least once, not exactly once.
- Logs carry the job id, attempt, error class and SMTP code only, never an address or credential.
- Start-up fails with the names of missing variables if the channel is enabled without a region, SMTP user name or password, sender, allow-list or base URL.

**Demonstration in the SES sandbox** (needs internet access and your own AWS account; nothing here creates cloud resources for you):

1. In the AWS console choose a region that has an SES SMTP endpoint. In SES, verify the sender identity and the recipient address of the demonstration mailbox (the sandbox only sends to verified addresses, at most 1 message per second and 200 per 24 hours).
2. In SES, create SMTP credentials for that region (they are not your AWS access keys).
3. Put the values only into your local, git-ignored `.env` (placeholders shown):

   ```bash
   NOTIF_EMAIL_ENABLED=true
   NOTIF_SES_REGION=eu-central-1
   NOTIF_SES_SMTP_USERNAME=<SES SMTP user name>
   NOTIF_SES_SMTP_PASSWORD=<SES SMTP password>
   NOTIF_EMAIL_FROM="musicbox <no-reply@verified-domain.example>"
   NOTIF_EMAIL_ALLOWED_RECIPIENTS=demo-recipient@example.com
   NOTIF_PUBLIC_BASE_URL=http://localhost:8080
   ```

4. Register the demonstration account in the app with the verified recipient address. Accounts that existed before this feature (demo seed) have no stored address yet; publish their addresses once with `docker compose run --rm seed python -m identity.cli publish-email-contacts` (idempotent).
5. Restart Notification: `docker compose up -d notification`. Its log says "Email channel enabled".
6. Log in as another user and follow the demonstration account. Check the job:

   ```bash
   docker compose exec mongo sh -c 'mongosh -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --quiet notifications --eval "db.email_jobs.find({}, {status: 1, attempts: 1, skip_reason: 1, error_code: 1, provider_message_id: 1}).toArray()"'
   ```

   Expect `status: "sent"`. `provider_message_id` is set only if the SES SMTP reply contained a message id.
7. Open the demonstration mailbox and confirm the message arrived; record this separately from step 6.
8. Optional checks: follow an account whose address is not allowed (job `skipped`, `recipient_not_allowed`); set a wrong `NOTIF_SES_SMTP_PASSWORD`, restart Notification and follow again (job `failed`, `smtp_535`, in-app notification still shown).
9. Set `NOTIF_EMAIL_ENABLED=false` again when you are done.

Never put real credentials or addresses into the repository, `.env.example`, screenshots or reports. If a credential leaks, delete it in AWS and create new SMTP credentials.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `required variable ... is missing` from Compose | Re-create `.env` from `.env.example` (new variables were added) |
| `seed` exits with code 2 | `IDENTITY_ADMIN_EMAIL` must be a real-looking address (not `*.local`) and the password must meet the policy |
| A new user's profile is 404 in Core for a moment | The projection is filled by an event; it normally arrives in < 1 s. Check `docker compose logs core-consumer` |
| Port 8080 in use | Set `GW_HTTP_PORT` in `.env` |
