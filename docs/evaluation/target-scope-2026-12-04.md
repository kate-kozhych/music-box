# Target-scope features: validation record (2026-12-04)

| Item | Value |
|---|---|
| Date | 2026-12-04 |
| Revision | `main` at `31440ae` plus an **uncommitted working tree** (dirty: about 105 changed or new paths, including earlier uncommitted documentation work). Nothing was committed or pushed. *Update 2026‑12‑08:* committed as `156b532`…`5eb7661` on `feat/search-artist-email-ranking` and merged into `main` as `7d23c01` (§4) |
| Machine | Apple Silicon Mac (arm64), macOS 26.7.3; Docker Engine 29.9.3; Node v26.12.0 on the host; Python 3.13 in the service images and Poetry environments |
| Browser | Playwright with the installed Google Chrome (`E2E_CHROMIUM_CHANNEL=chrome`); Firefox and WebKit were not run |
| Email channel | Disabled (`NOTIF_EMAIL_ENABLED` unset, default `false`) in every run below |
| Scope | User search, artist page, top-rated ranking, new-follower email (`planned-features.md` §0) |
| Earlier records | `acceptance.md`, `pass1.md`, `b39.md` are unchanged; they describe the application before these features |

This record lists what was run and what was not. It makes no claim that the application is free of defects.

## 1. Automated checks

| Check | Command | Result |
|---|---|---|
| Lint | `make lint` (Ruff, Ruff format, mypy for every Python project, import-linter, service isolation, ESLint, Prettier, `tsc`) | Passed |
| Shared library | `make test-common` | 144 passed |
| Service suites on real datastores | `make test-docker` | Identity 152 passed; Core 762 passed; Notification 176 passed (re-run after the last Notification change: 176 passed) |
| Frontend unit and component tests | `make test-fe` | 21 suites, 279 tests passed |
| Contracts | `make contracts-check` | Passed (OpenAPI documents and event schemas match the code) |
| Production bundle | `cd frontend && npm run build`; `npm run build-storybook` | Both built. Warning: the main chunk is 500.42 kB, just over Vite's 500 kB advisory limit (497.75 kB in `b39.md`) |

The Notification suite includes the email tests: fake sender for job creation, allow-list, skip rules, retries and backoff (421, 451, 454, timeout), permanent failure (554), lease takeover, the crash window between SES acceptance and `sent` (sender called twice, job `sent` once with 2 attempts, in-app notification unchanged), contact versions and tombstones, deletion, routing, logs without addresses, disabled mode, fail-fast settings and readiness without SES; and a loopback SMTP stub with a self-signed certificate for STARTTLS and implicit TLS, authentication, reply-code mapping, untrusted certificates, timeouts and refused connections. No test reached AWS or the internet.

## 2. Local stack

A disposable Compose project (`COMPOSE_PROJECT_NAME=mbfeat1204`, gateway on port 18250, demo seed loaded) was rebuilt from the working tree with `docker compose up -d --build --wait`. The user's own `musicbox` project and its data were not touched.

| Check | Result |
|---|---|
| Start-up | All services healthy; the Notification log says "Email channel disabled" |
| Contact backfill | `docker compose run --rm seed python -m identity.cli publish-email-contacts`: first run queued 19 events, second run 0 (idempotent). Notification stored 19 contacts and created 0 email jobs (channel disabled) |
| Smoke | `python3 tools/smoke_api.py http://localhost:18250`: all 140 checks passed |
| Browser suite | `cd e2e && E2E_CHROMIUM_CHANNEL=chrome E2E_BASE_URL=http://localhost:18250 npx playwright test --trace off`: 45 passed, 2 skipped (the stack-control tests). Re-run of `resilience.spec.ts` with `E2E_COMPOSE_PROJECT=mbfeat1204`: 8 passed, including the two skipped before |

The browser suite includes the new `discovery.spec.ts`: People search → profile with an axe check; People tab at 360 px; album → artist → album; artist page at 360 px; unknown artist; Popular / Top rated switch with back and forward and an axe check; Top rated at 360 px.

## 3. Not run

- The real Amazon SES sandbox demonstration (US-048 AC6; `planned-features.md` §1.5 criteria 2–4 and 7). No message was sent through SES and nothing was seen in a mailbox. Steps: README "Email through Amazon SES (optional)" and `acceptance/manual-checklist.md` §12.
- The manual checklist (`acceptance/manual-checklist.md` §11 and §12) was not walked through by a person.
- Firefox and WebKit, performance and propagation measurements (NFR-010…015, NFR-081/082), and a start from a fresh `.env` copied from `.env.example` (the stack above used the existing local `.env`, which has no email variables).
- GitHub Actions, because nothing was pushed.

## 4. Re-run before the commit (2026-12-08)

Same machine; every Docker run in a disposable Compose project; the `musicbox` project was not touched.

| Check | Result |
|---|---|
| `make lint`, `make contracts-check` | Passed |
| `make test-common` | 144 passed |
| `make test-fe` | 279 passed in five runs in a row, after one test fix: `discoverRanking.test.tsx` waited for the heading but not for the list, and failed in 2 of 4 earlier full runs |
| `make test-docker` | Identity 152, Core 762 (including `makemigrations --check`), Notification 176 passed |
| Migrations on a fresh stack | Core `users.0004_user_profile_display_name_idx` applied; Identity at revision `0003` |
| Browser suite (Chrome channel, `E2E_COMPOSE_PROJECT` set) | Two fresh stacks: 46 passed, 1 failed (`resilience.spec.ts` "replayed events are delivered again…": 44 replayed events, 0 consumed). Cause: the embedded Celery beat had crashed (§5). A third fresh stack where beat stayed up: **47 passed** |

## 5. Email opt-out and beat fix (2026-12-09)

| Item | Value |
|---|---|
| Revision | Branch `feat/email-opt-out-beat-schedule` from `main` `7d23c01`: `dd8957d` new-follower email opt-out (B‑54), `363f457` in-memory celery beat schedule |
| Email channel | Disabled in every run; no message was sent through SES |

**Beat diagnosis.** On a fresh stack (`mbbeat1`) the failure was reproduced after the third `docker compose restart core-worker`: the beat child process ended with `dbm.sqlite3.error: locking protocol` while writing `/tmp/celerybeat-schedule` (Celery `PersistentScheduler` → `shelve` → `dbm.sqlite3` on Python 3.13). The worker and its health check stayed healthy; the dead beat process remained as a zombie, so no outbox sweep ran. A single process writing the same kind of file 6,000 times in the same container had no error, so the failure needs the worker's process setup. Both schedules are fixed intervals, so the fix drops the file: beat uses the in-memory `celery.beat.Scheduler` (`architecture.md` §8).

| Check | Result |
|---|---|
| `make lint`, `make contracts-check` (OpenAPI and RTK clients regenerated) | Passed |
| `make test-common` | 144 passed |
| `make test-fe` | 281 passed, three runs in a row (2 new Settings tests) |
| `make test-docker` | Identity 152, Core 764 (2 new beat tests), Notification 190 (14 new opt-out tests) passed |
| Fresh stack `mbbeat2` with the fix, demo seed | 8 restarts of `core-worker`: 9 beat starts, 0 beat errors, 36 scheduled `publish-outbox` sends, no schedule file in the container |
| Smoke (`tools/smoke_api.py`) | All checks passed |
| Email preferences through the gateway | Guest `401`; new user `{follow_email_enabled: true}`; `PUT false` then `GET` → `false` |
| Settings page in Chrome through the gateway | Toggle checked by default; turned off, still off after a reload |
| Browser suite (Chrome channel, `E2E_COMPOSE_PROJECT=mbbeat2`) | **47 passed**; then three times: restart `core-worker`, run the two real-stack tests in `resilience.spec.ts` → 2 passed each time; 0 beat errors in the worker log |

**Still not done (not claimed by this record):** the real SES sandbox demonstration (US‑048 AC6, §3), so SES acceptance and mailbox delivery are unverified; performance and propagation targets (NFR‑010…015, NFR‑081/082; B‑42 and B‑43 were dropped on 2026‑12‑02) are unmeasured; Firefox and WebKit were not run (only the installed Google Chrome); the manual checklist §11–§12 has not been walked through by a person.
