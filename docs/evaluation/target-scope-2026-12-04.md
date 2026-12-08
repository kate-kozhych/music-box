# Target-scope features: validation record (2026-12-04)

| Item | Value |
|---|---|
| Date | 2026-12-04 |
| Revision | `main` at `31440ae` plus an **uncommitted working tree** (dirty: about 105 changed or new paths, including earlier uncommitted documentation work). Nothing was committed or pushed |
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
