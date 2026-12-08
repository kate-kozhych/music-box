# Acceptance preparation: validation record and known limitations

| Item | Value |
|---|---|
| Date | 2026-12-02 |
| Branch | `feat/frontend-admin-moderation`, local only (not pushed, not merged into `main`) |
| Final code | `06d9c47` (all checks below ran on it; later commits change documentation only) |
| Machine | Apple Silicon Mac, 10 CPUs, 32 GB; Docker Desktop with 10 CPUs and 7.7 GB |
| Earlier evidence | `b39.md` (responsive and accessibility pass), `pass1.md` (demo seed, D-1, browser suite) |

*Update (2026-12-02, evening):* `feat/frontend-admin-moderation`, `test/demo-seed-e2e` and `docs/acceptance-prep` were merged into `main` with merge commits `8713d1d`, `4e4ab10` and `b4b2569`, followed by the documentation commit `31440ae`; `origin/main` pointed to `31440ae` when this note was written. GitHub Actions results for these commits were not checked. The checks below ran before that merge, on `06d9c47`.

This record lists what was run and what was not. It makes no claim that the application is free of defects or fully secure.

## 1. Home feed latency investigation

A user following 500 accounts on the D-1 dataset (`d1_user_0001`) saw about 3.8–5 s for `GET /api/v1/feed` right after `make d1`.

- Warm database: about 70 ms through the gateway (ten calls); the feed SQL took about 60–80 ms (`EXPLAIN ANALYZE`: 501 index lookups on `activity_actor_recent_idx`, 10,521 rows, no full scan).
- Same request right after a fresh load: 4.7–5.7 s in six calls, falling to 70 ms minutes later with no code or data change. The query was not the cause; the optimizer's statistics still described the empty tables.
- Fix (`06d9c47`): the D-1 loader runs `ANALYZE TABLE` on every table it fills. On a new project the first six calls after loading took 0.46, 0.28, 0.21, 0.12, 0.11 and 0.10 s.
- Unchanged: the feed SQL, cursor pagination, visibility rules and permissions. Checked by the existing Core feed tests and by paging 100 items with cursors (100 unique, correctly ordered).
- Also fixed in the loader: it held about a million objects in memory and got MySQL killed on this Docker VM; it now saves per table (peak about 330 MB, sampled with `docker stats`).

These are single-user manual timings on one machine, not the NFR-010 p95 measurement (LP-1 with k6 was not run).

## 2. Final verification

Run on the final code unless stated. "Fresh" means a new Compose project with empty volumes; images were rebuilt by Compose with the layer cache.

| Check | Result |
|---|---|
| `make lint` (Ruff, mypy strict, import contracts, isolation, ESLint, Prettier, tsc) | Pass |
| `make test-common` | Pass, 140 tests |
| `make test-docker` (real PostgreSQL, MySQL, MongoDB, RabbitMQ, Redis) | Pass: Identity 149, Core 704, Notification 122 |
| `make test-fe` (Jest) and `npm run build` | Pass: 258 tests; build succeeded |
| `make contracts-check` | Pass; no endpoint or event changed |
| Playwright on a fresh seeded stack, Chrome desktop and Pixel 7 emulation, real-stack outage and replay tests enabled | Pass, 40/40 (8 journeys, negative cases, axe on 10 pages, keyboard, mobile, failure/recovery) |
| `make smoke` on the same stack | Pass |
| Startup guide (`acceptance/startup.md`) on a clean `git archive` of `06d9c47` in project `mbaccept`, port 18250: `make up`, `make seed`, `make ps`, `make down`, `make up` | Pass: `make up` 27 s and `make seed` 25 s (cached images); all 11 services healthy; SPA served; after the restart `demo_mira` logged in and still had 15 unread notifications |
| Manual checklist (`acceptance/manual-checklist.md`) | Not run by the author yet |
| Firefox, WebKit/Safari, Edge | **Not run**: engines not installed; the CI job that would run them has never executed |
| Remote CI (GitHub Actions) on this branch | **Not run**: nothing pushed |
| Screen readers, real phones and tablets | Not run (`b39.md` §5 has the script) |
| Clean-machine walkthrough by a second person (requirements §11.1; numbered §12.1 before the 2026-12-02 renumbering) | Not run |

## 3. Known limitations

**Not built (deferred in `backlog.md` §5):** user search, artist pages, favourites, comment replies, content-owner comment deletion, role changes, "listen on" links and genre browsing. Email notifications are not implemented; whether they are reported as deferred is an open author decision (`documentation-audit.md`). *Update (2026-12-02, after this record):* the author made user search, the artist page and the new‑follower email mandatory for the target version. They are planned and not implemented; the checks above were run without them and say nothing about them (`planned-features.md`). *Update (2026‑12‑04):* they are now implemented; their checks are recorded separately in `target-scope-2026-12-04.md`, and this record is unchanged.

**Behaviour to expect:**
- Offline catalog of 278 recorded MusicBrainz albums; no cover art, placeholders instead. Live MusicBrainz mode was not part of this validation.
- Notifications, profile changes and blocks travel by events and appear after a short delay; the delay was not measured (NFR-081/082 target 2 s).
- Registration is limited to 10 accounts per hour per address and login to 5 failures per 15 minutes.
- Admins cannot see private diary entries, by design.
- Account erasure leaves the documented historical traces (ADR-0010).

**Not evaluated:**
- Performance targets NFR-010…015 (k6 LP-1/LP-2 not written or run); only the single-user timings in §1 exist.
- Security checks of B-43 (ZAP baseline, dependency audit, secret scan); security relies on the automated permission and auth tests.
- WCAG 2.2 AA beyond the automated axe subset and the B-39 checks; no screen-reader test.
- ADRs remain "Proposed" pending the author's decision.

**Evaluation tools:** D-1 synthetic albums carry generated identifiers, so their MusicBrainz attribution link leads nowhere; load D-1 only into a separate benchmark project. D-1 has no historical notifications.
