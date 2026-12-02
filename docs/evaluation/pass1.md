# Pass 1: repeatable demo data and functional scenario testing

| Item | Value |
|---|---|
| Date | 2026-12-02 |
| Branch | `feat/frontend-admin-moderation` (local, not pushed) |
| Code under test | `ca3a7e8` (B-40 data) and `bfaf6ea` (B-41 browser tests), on top of `1a6b1c3` (B-39) |
| Machine | Apple Silicon Mac, 10 CPUs, 32 GB; Docker Desktop with 10 CPUs and 7.7 GB |
| Browser | Google Chrome 158 through Playwright 1.64.1 (`E2E_CHROMIUM_CHANNEL=chrome`); axe-core through `@axe-core/playwright` |
| Remote CI | **Not run.** Nothing was pushed; the new CI steps are untested on GitHub Actions |

## 1. Scope decisions

- **B-44 (legacy vs 2.0 comparison) and B-53 (similarity reports) are removed from scope by the author.** Neither was executed, so there is no comparison or similarity result to cite. The original rationale stays in `backlog.md`, `requirements.md` NFR-083 and §12.2, and `implementation-plan.md` §6.3. ADR-0009, `tech-stack.md` and `architecture.md` R8 still describe the check; their wording waits for the open ADR-status decision (`documentation-audit.md` D1). Legacy source was not opened.
- **Later passes (documented, not started):**
  - Pass 2: k6 LP-1/LP-2 on D-1 (B-42), notification and block/delete propagation latency (NFR-081/082; the 2-second figure is a target, not a measurement), limited security checks (B-43).
  - Pass 3: clean-checkout deployment walkthrough, the author's manual acceptance checklist, final documentation (B-45).
- No product features were added.

## 2. What was built

**Demo seed (B-40, US-045).** `make seed` runs four idempotent jobs: `seed` (bootstrap admin), `seed-catalog` (278 recorded MusicBrainz albums, 110 artists), `seed-demo` (Identity: 12 accounts `demo_mira` … `demo_oskar` through the register use case) and `seed-demo-content` (Core: 33 follows, 20 ratings, 8 reviews, 16 diary entries of which 4 private and 3 re-listens, 10 posts, 11 comments, 21 likes through the normal services; their outbox events create 65 notifications). The two demo jobs use the Compose profile `demo`, so `make up` does not add demo data; `make seed` builds them before running.

Local-only credentials: demo users `demo_*` / `Listen-Demo-2026` (`IDENTITY_DEMO_PASSWORD`); admin from `.env` (`.env.example`: `admin` / `change-me-Admin-Passw0rd`); D-1 users `d1_user_0001` … / `Bench-D1-2026` (Identity setting default `d1_password`).

Rules: only missing records are added; an existing demo record is never changed; other users are never touched; a demo username or email held by another account stops the Identity job before it writes anything; blocked or deleted demo accounts get no new content. No external HTTP; the register use case is called in-process, as the bootstrap admin already was, so the HTTP registration throttle is neither involved nor changed.

**D-1 generator (requirements §8.1).** `COMPOSE_PROJECT_NAME=<new project> make d1` (refused for `musicbox`). Identity `generate-d1`, Core `generate_d1` and Notification `notifier.benchmark` each require `--benchmark-stack` and refuse a database with non-benchmark users. Shared, deterministic identities and random streams come from `musicbox_common.benchmark` (seed 20261202). Loading bypasses events, so the generators write the projections themselves: Core user profiles, Notification user snapshots (through the projection code), feed activities by the live rules (posts, reviews, ratings without a review, public diary entries), album rating stats and like/comment counters; tests check stats and counters against the existing rebuild functions. Synthetic albums and artists are titled "D-1 synthetic …" with UUID5 identifiers outside MusicBrainz. Limitations: no historical D-1 notifications; the album page's MusicBrainz link is meaningless for synthetic albums, so D-1 belongs only in a benchmark project.

**Browser suite (B-41).** `e2e/`, 40 tests (35 desktop, 3 `@mobile`, 2 real-stack). See `e2e/README.md`.

## 3. Release checklist

Results are from local runs at the commits above unless the row says otherwise. "Browser" = Playwright against the Compose stack; "mocked" = Playwright with one API response replaced; "service" = existing or new pytest suites on real datastores.

| # | Scenario | Type | Result | Evidence | Blocker / note |
|---|---|---|---|---|---|
| D1 | Demo seed creates ≥ 10 users, catalog, follows, ratings, reviews, public/private diary, posts, comments, likes, notifications | Automated: service + stack | Pass | `test_demo_seed.py` (Identity 6, Core 11); stack counts in §2 | — |
| D2 | Seeding twice: no duplicates, no change to unrelated users | Automated: service + stack | Pass | Service tests compare every table; stack: a non-demo user followed, rated and posted, then the second `make seed` changed **0 of 32 tables** (`tools/seed_snapshot.py --compare`) | — |
| D3 | Seed time ≤ 60 s (NFR-005) | Automated: stack | Pass | `make seed` 20–33 s on a new project, 15 s when repeated | Includes the demo-job image build |
| D4 | D-1 deterministic, isolated, backfilled | Automated: service + stack | Pass | `test_d1_generator.py` (12), `test_d1_accounts.py` (5), `test_d1_snapshots.py` (3), `test_benchmark.py` (6); full D-1 written in 46 s with exactly the §8.1 counts (190,196 activities) | — |
| B1 | Register → logout → login; reload keeps session; account switch; login redirect back | Browser | Pass | `auth.spec.ts` | — |
| B2 | Search → album → rate → review create/edit/delete | Browser | Pass | `reviews.spec.ts` | — |
| B3 | Diary public, re-listen, private; private hidden from guest, other user and admin (list and direct URL) | Browser | Pass | `diary.spec.ts` | — |
| B4 | Post with album reaches follower's home feed and explore | Browser | Pass | `social.spec.ts` | — |
| B5 | Like + comment → notifications → read one, read all, open from inbox | Browser | Pass | `notifications.spec.ts` | — |
| B6 | Follow/unfollow changes the home feed | Browser | Pass | `social.spec.ts` | — |
| B7 | Admin hides/restores a review; blocks a signed-in user (session ended, login refused, profile gone), unblocks | Browser | Pass | `admin.spec.ts` | Block reaches Core asynchronously; the test waits up to 20 s |
| B8 | Mobile viewport: bottom navigation, no horizontal scroll, dialog fits | Browser (Pixel 7) | Pass | `accessibility.spec.ts` `@mobile` | Emulated, not a real phone |
| N1 | Invalid input: weak password, taken username, wrong password, empty review, empty comment, future listen date | Browser | Pass | auth, reviews, notifications, diary specs | — |
| N2 | Ownership denials: other user's review/post edit, regular user on admin pages | Browser | Pass | reviews, social, admin specs | — |
| N3 | Deleted or missing content: deleted review and post, hidden review, blocked profile → "Page not found" | Browser | Pass | reviews, social, admin specs | — |
| A1 | axe: 0 critical/serious on login, register, feed, explore, search, album, review editor, diary, profile, notifications | Browser | Pass | `accessibility.spec.ts` | Automated subset of WCAG only; B-39 §5 manual items still open |
| A2 | Skip link first; dialog keeps focus, Escape returns it; rating by arrow keys | Browser | Pass | `accessibility.spec.ts` | — |
| R1 | Notification outage: error on its page, rest of app works, recovers | Mocked + browser on real stack | Pass | `resilience.spec.ts` (mocked 503; real `docker compose stop/start notification`, events queued meanwhile arrive afterwards) | — |
| R2 | Duplicate delivery | Browser on real stack + service | Pass | `resilience.spec.ts` replays Core events with `replay_events` and checks every copy was consumed with no new notification; `notification/tests/integration/test_consumer.py::test_duplicate_delivery_of_the_same_event_creates_one_notification`; `core/.../test_consumer.py::test_handler_failure_rolls_back_and_redelivery_is_processed_once` | — |
| R3 | Session expiry: access token refreshed transparently; ended session signs out and guards pages | Mocked (one 401) + real refresh endpoint | Pass | `resilience.spec.ts` | Expiry simulated; the 15-minute TTL was not waited out |
| R4 | Failed mutation reported and not shown as saved | Mocked (500) | Pass | `resilience.spec.ts` | — |
| R5 | Network failure keeps the draft; server error page retries | Mocked (abort, 503) | Pass | `resilience.spec.ts` | — |
| R6 | Broker down / relay retry | Service | Pass (existing) | `identity/.../test_outbox_relay.py`, `core/.../test_consumer.py::test_broker_failures_back_off_and_recover`, `notification/.../test_broker_recovery.py` | Not browser-suited |
| S1 | Stability | Browser | Pass | 120/120 with `--repeat-each 3`, 4 workers | — |
| F1 | Final run from the committed tree `bfaf6ea` on new project `mbpass1final` | Automated: stack + browser | Pass | rebuilt images; `make seed` twice → 0 of 32 tables changed; Playwright 40/40 (Chrome + Pixel 7, real-stack tests enabled); `make smoke` passed | — |
| E1 | Firefox and WebKit (NFR-056) | Browser | **Not run** | Engines not installed locally; downloading them needs the author's approval | CI job prepared, never executed |
| Q1 | Lint, types, import contracts, isolation, ESLint, Prettier, tsc | Automated | Pass | `make lint`; `npm run typecheck` in `e2e/` | — |
| Q2 | Service suites | Automated: Docker | Pass | common 140, Identity 149, Core 703, Notification 122 | — |
| Q3 | Frontend | Automated | Pass | Jest 258/258; `npm run build` | Frontend code unchanged in Pass 1 |
| Q4 | Contracts | Automated | Pass | `make contracts-check` | No endpoint or event changed |
| Q5 | Gateway smoke | Automated: stack | Pass | `make smoke` on the seeded test stack | — |
| C1 | CI browser job and demo-seed check | — | **Not executed** | `.github/workflows/ci.yml` jobs `e2e` and the new `compose-smoke` step | Needs a push, which was not requested |

## 4. Defects

- **No product defect was confirmed** by the new suites. Two early test drafts passed for the wrong reason (a "not shown" check ran before the page loaded); they now check a positive state first, and one of them showed that a block reaches Core after a short delay, which is now waited for explicitly.
- Defects in the new seed code found before committing: demo ratings were written in stars instead of half-star units (regression test `test_us045_demo_ratings_are_stored_in_half_star_steps`), and `make seed` could reuse a stale demo-seed image (now built on each run).
- **For Pass 2:** on the full D-1, `GET /api/v1/feed` for a power user (follows 500) took about 3.8 s per request in three manual calls. This is an observation, not a measurement. *Update:* traced to stale optimizer statistics right after the bulk load and fixed in the loader (`06d9c47`); see `acceptance.md`.

## 5. Builds and runs

| What | How |
|---|---|
| Service images | Built by Compose from the working tree with layer cache, then rebuilt for the final run from the committed tree (`mbpass1final`) |
| Test runners | `docker compose --profile test run --build` on project `mbpass1test` |
| Disposable projects | `mbpass1test`, `mbpass1e2e` (port 18240), `mbpass1d1` (18241, full D-1), `mbpass1final` (18242). The `musicbox` volumes and stashes were not touched |
| Not done | Remote CI, Firefox, WebKit, real devices, screen readers |

## 6. Rerun

```bash
export COMPOSE_PROJECT_NAME=mbe2e GW_HTTP_PORT=18240 IDENTITY_REGISTER_MAX_PER_HOUR=10000
docker compose up --build -d --wait gateway core-consumer core-worker notification
make seed
python3 tools/seed_snapshot.py > /tmp/first.json && make seed && python3 tools/seed_snapshot.py --compare /tmp/first.json
cd e2e && npm ci && E2E_BASE_URL=http://localhost:18240 E2E_COMPOSE_PROJECT=mbe2e E2E_CHROMIUM_CHANNEL=chrome npx playwright test
```

D-1: `COMPOSE_PROJECT_NAME=mbd1 GW_HTTP_PORT=18241 docker compose up --build -d --wait gateway core-consumer core-worker notification`, then `docker compose run --rm seed`, `docker compose run --rm seed-catalog` and `COMPOSE_PROJECT_NAME=mbd1 make d1`.

## 7. Inputs ready for Pass 2

- `make d1` and the running `mbpass1d1` project (full D-1, port 18241, users `d1_user_0001…1000`, power users `0001…0010`).
- The feed latency observation in §4 and the block-propagation delay seen in `admin.spec.ts`.
- Notification propagation can be timed from the same like/comment flow the browser suite uses; replay and outage hooks are in `e2e/tests/support/stack.ts`.
- Open: no k6 scripts yet (`load/`), no HW-REF record, Firefox/WebKit and remote CI unexecuted.
