# Starting Music Box for an acceptance test

Everything runs locally in Docker. No cloud account or internet access is needed after the images are built; the catalog is offline.

## 1. Prerequisites

- Docker Desktop (or Docker Engine) with Compose v2, at least 4 CPUs and 8 GB of memory assigned to Docker.
- GNU Make and Python 3 (both are present on macOS with the Xcode command-line tools).
- About 6 GB of free disk space for images and volumes.
- A browser. Chrome is the tested browser.

## 2. Start

From the repository root:

```bash
cp .env.example .env
```

```bash
make up
```

```bash
make seed
```

`make up` builds the images and starts the stack in the background. The first build downloads base images and dependencies and can take several minutes; later starts take under a minute. `make seed` creates the admin account, the offline catalog (278 albums), the demo accounts and their content; it takes about 30 seconds and can be repeated safely.

Check that everything is healthy:

```bash
make ps
```

All eleven services should show `healthy`. The one-off jobs (`migrate-*`, `seed*`) finish and are not listed.

Open **http://localhost:8080**.

To keep an existing installation untouched, use a separate project and port first, for example `COMPOSE_PROJECT_NAME=mbaccept` and `GW_HTTP_PORT=8090` in `.env`, then open http://localhost:8090.

## 3. Accounts (local only)

| Who | Username | Password |
|---|---|---|
| Admin | `admin` | `change-me-Admin-Passw0rd` |
| Demo users | `demo_mira`, `demo_tomasz`, `demo_noor`, `demo_jonas`, `demo_amara`, `demo_kenji`, `demo_sofia`, `demo_liam`, `demo_zainab`, `demo_pavel`, `demo_ines`, `demo_oskar` | `Listen-Demo-2026` |

Useful demo users: `demo_mira` has reviews, notifications and a private diary entry; `demo_sofia` has several private listens; `demo_oskar` follows everyone, so his home feed is full. New accounts can be registered in the app; the default limit is 10 registrations per hour from one address.

These passwords are for a local demo only. Change them in `.env` (`IDENTITY_ADMIN_PASSWORD`, `IDENTITY_DEMO_PASSWORD`) before seeding if the machine is shared.

## 4. Stop and restart

| Action | Command | Data |
|---|---|---|
| Stop | `make down` | kept |
| Start again | `make up` | kept; no need to seed again |
| Rebuild after pulling new code | `make up`, then `make seed` | kept |
| Start from nothing | `make reset`, then `make up` and `make seed` | **deleted**: all accounts, content and signing keys |

## 5. Troubleshooting

| Symptom | What to do |
|---|---|
| `required variable ... is missing` | Copy `.env.example` to `.env` again; a new variable was added |
| `Bind for 0.0.0.0:8080 failed: port is already allocated` | Set `GW_HTTP_PORT=8090` (or another free port) in `.env`, run `make up` again and use that port |
| `all predefined address pools have been fully subnetted` | Docker has run out of networks from old projects. Remove unused ones with `docker network prune` (it deletes no data) and run `make up` again |
| A service stays `starting` or `unhealthy` | Run `make logs` and look at the named service. Docker needs enough memory; restart Docker Desktop and run `make up` |
| `make seed` fails with "no Core profile yet" | The stack was not fully up. Wait until `make ps` shows healthy and run `make seed` again |
| The page loads but shows "Something went wrong on our side" | A service is restarting; reload after a few seconds. `make ps` shows which one |
| No notifications appear | They arrive a moment after the like or comment. Reload the Notifications page; if they still don't appear, check `docker compose logs notification` |
| A newly blocked user still appears for a second | The block reaches the content service by an event; reload |
| Login says "Too many attempts" | Five wrong passwords lock that username for 15 minutes from your address |
| Registration says "Too many attempts" | More than 10 accounts per hour from one address; use the demo accounts |
| Album covers are placeholders | Expected: no cover art is bundled in offline mode |

## 6. Optional automated checks

`make smoke` runs the gateway walkthrough against the running stack (with a changed port, run `GW_HTTP_PORT=8090 make smoke`). It registers a few accounts, which counts towards the hourly registration limit. The browser suite and its settings are described in `e2e/README.md`; it registers many accounts, so run it against a separate project with a raised registration limit as described there, not against the stack you test by hand.
