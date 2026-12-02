# Browser end-to-end tests (B-41)

Playwright tests that drive the real SPA through the gateway of a running, seeded Compose stack. They cover the eight NFR-024 journeys, negative and permission cases, axe checks on the ten NFR-051 pages, keyboard and dialog behaviour, a phone viewport, and failure/recovery scenarios. The scenario list and the latest results are in [`docs/evaluation/pass1.md`](../docs/evaluation/pass1.md).

## Run against a disposable stack

Use a separate Compose project so the `musicbox` demo volumes are never touched. The browser tests register many accounts from one address, so this stack raises the registration limit (the production default of 10 per hour stays in `.env`).

```bash
export COMPOSE_PROJECT_NAME=mbe2e GW_HTTP_PORT=18240 IDENTITY_REGISTER_MAX_PER_HOUR=10000
docker compose up --build -d --wait gateway core-consumer core-worker notification
make seed
cd e2e && npm ci
E2E_BASE_URL=http://localhost:18240 E2E_COMPOSE_PROJECT=mbe2e npx playwright test
```

Remove the stack afterwards with `docker compose -p mbe2e down -v`.

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:8080` | Gateway of the stack under test (`make test-e2e` uses `GW_HTTP_PORT`) |
| `E2E_ENGINES` | `chromium` | Comma-separated desktop engines: `chromium`, `firefox`, `webkit` |
| `E2E_CHROMIUM_CHANNEL` | bundled Chromium | `chrome` uses the installed Google Chrome instead of a downloaded Chromium |
| `E2E_COMPOSE_PROJECT` | unset | Enables the real-outage tests, which stop and start `notification` and replay Core events. Refused for `musicbox` |
| `E2E_ADMIN_USERNAME` / `E2E_ADMIN_PASSWORD` | `.env.example` values | Bootstrap admin |
| `E2E_DEMO_PASSWORD` | `Listen-Demo-2026` | Demo account password |
| `E2E_WORKERS` | 3 | Parallel workers |

The `mobile-chromium` project (Pixel 7) runs only tests tagged `@mobile`. Without `E2E_COMPOSE_PROJECT` the two real-stack tests are reported as skipped, never as passed. Engines that are not installed fail at launch; install them with `npx playwright install firefox webkit`.

## Conventions

- Accessible selectors only (roles, labels, visible text); no CSS or test IDs.
- Every test creates its own accounts and content through the API. The demo data is read, never changed.
- Waits are bounded and condition-based (`expect`, `expect.poll`, `toPass`); no fixed sleeps. Every "not shown" assertion follows a positive check that the page has loaded.
- Reports go to `playwright-report/` and `test-results/` (both ignored by Git).
