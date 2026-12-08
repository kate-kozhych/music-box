# ADR‑0008 — Local deployment

**Status:** Proposed · **Date:** 2026‑10‑18 · **Related:** NFR‑001…009, US‑044…047, `architecture.md` §8, `diagrams/08-docker-deployment.mmd`

## Decision

- **Monorepo, one Compose project** (`compose.yaml` at the root) with health checks and `depends_on: condition: service_healthy`. There are no external networks, no fixed `container_name`, and no `sleep` workarounds.
- **Dev/prod stages** (a description commitment): multi‑stage Dockerfiles (`dev` = hot reload and dev dependencies; `prod` = slim, non‑root, production server). `docker compose up` uses the **prod** targets, giving a reproducible demo. `docker compose -f compose.yaml -f compose.dev.yaml up` gives the dev targets, with bind mounts and Vite HMR.
- **Production servers:** gunicorn + uvicorn workers (Identity, Notification), gunicorn (Core WSGI, 3 workers), Celery worker (+ beat in the same container with `-B` for the demo), a separate `core-consumer` container (`manage.py consume_events`), and Nginx serving a static API landing page until frontend deployment is completed.
- **Migrations and seed:** one‑off services `migrate-identity` and `migrate-core` (Alembic and Django migrate), `seed` and `seed-catalog` (idempotent, run after migrate). The application services depend on `migrate` completing successfully (`service_completed_successfully`).
- **Profiles:** default runs the backend; `test` supplies isolated service test runners. Mailpit, k6 and S3 remain future/optional tooling, not usable default services. *Note (2026-12-02):* Mailpit is planned as part of the target scope for the new‑follower email; it is still not in `compose.yaml` (`planned-features.md` §1, open question EQ‑3). *Update (2026‑12‑03):* Mailpit is no longer planned. The new‑follower email will use Amazon SES as an external SMTP service, off by default, so no container, profile or published port is added for email and NFR‑007 is kept without an exception. *Update (2026‑12‑04):* implemented as planned: Compose only passes the `NOTIF_EMAIL_*`, `NOTIF_SES_*` and `NOTIF_PUBLIC_BASE_URL` variables (defaults off and empty) to `notification` and `notification-tests`. The dev override exposes datastore/management ports.
- **Networks:** `edge` (gateway + APIs + `core-worker` for live catalog refreshes) and `backend` (`internal: true`). Only the gateway publishes a host port by default.
- **Configuration:** one root `.env` (from `.env.example`). Per‑service variables are prefixed (`IDENTITY_*`, `CORE_*`, `NOTIF_*`). Defaults allow start‑up with `CATALOG_MODE=offline`. The JWT keys are generated, not configured.
- **Make targets** (or a `justfile`): `up`, `down`, `reset`, `seed`, `test`, `test-e2e`, `lint`, `load-test`.

## Consequences

- 11 long‑running containers (`architecture.md` §8). Cold start target: ≤ 180 s with images built (NFR‑002 v0.2).
- One command after `cp .env.example .env` (NFR‑001 is preserved).

CI waits for the long-running services explicitly: an exited successful seed job must not be treated as an unhealthy daemon. M4 startup passed on GitHub at `fd2883b`; M5 and later changes require their own remote CI run after a user-authorized push.
