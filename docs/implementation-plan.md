# Musicbox 2.0 — Implementation Plan

| Item | Value |
|---|---|
| Status | 0.2 — Phase 3 dependency plan with backend M1–M5 implemented. Frontend and evaluation remain; see `backend-handoff.md` for current evidence and exceptions |
| Related | `architecture.md` (what is built), `backlog.md` v0.2 (task list, sizes, effort), `tech-stack.md`, `database-design.md`, `api-design.md`, `adr/` |
| Diagram | `diagrams/10-implementation-order.mmd` (embedded in §4) |

**Marking:** **[C]** confirmed · **[D]** decision · **[A]** assumption.

---

## 1. Principles

1. **Vertical slice first.** The riskiest part of the chosen architecture is the distributed plumbing (tokens across services, outbox, projections). It's built and measured in M1, before any music feature, so the checkpoint (backlog §4) is based on real data.
2. **Contracts before code.** Events and endpoints follow `api-design.md`. Each change to a contract updates that file (and later the generated schema) in the same commit.
3. **Tests with each item.** No item is done without its unit/integration tests and its permission‑matrix rows (NFR‑022).
4. **Simplest thing that meets the requirement.** The removable complexity list (`architecture.md` §10.2) is the first lever, before any Must is cut.

---

## 2. Monorepo Structure **[D]**

Location: a **new** folder, **[C]** `~/PycharmProjects/music-project/musicbox/` (new Git history; decided at P4‑01, replaces the earlier assumption `~/PycharmProjects/musicbox2`). The Phase 2/3 `docs/` folder was moved into it at P4‑01.

```
musicbox/
├── README.md                     quick start, demo accounts, troubleshooting
├── compose.yaml                  default: prod targets, offline catalog
├── compose.dev.yaml              dev override: bind mounts, autoreload, Vite, exposed DB ports
├── .env.example                  every variable, commented; prefixes IDENTITY_, CORE_, NOTIF_, GW_
├── Makefile                      up, down, reset, seed, lint, test, test-e2e, load-test
├── .github/workflows/ci.yml
├── packages/
│   └── musicbox-common/          src/musicbox_common/{auth,events,errors,pagination,logging}/
│                                 + adapters/{django,fastapi}.py, tests/
├── services/
│   ├── identity/
│   │   ├── pyproject.toml, Dockerfile (targets: dev, prod), alembic.ini
│   │   ├── src/identity/
│   │   │   ├── bootstrap.py      composition root (wires adapters to ports once)
│   │   │   ├── app.py            FastAPI factory, lifespan (outbox relay, JWKS keys)
│   │   │   ├── settings.py, cli.py
│   │   │   ├── kernel/           uow.py, clock.py, ids.py, outbox.py, errors.py
│   │   │   ├── accounts/         model.py, commands.py, handlers.py, ports.py, sql.py, http.py
│   │   │   ├── sessions/         model.py, commands.py, handlers.py, ports.py, signer.py, store.py, http.py
│   │   │   ├── avatars/          handlers.py, ports.py, local_storage.py, http.py
│   │   │   └── administration/   commands.py, handlers.py, queries.py, http.py
│   │   ├── migrations/           Alembic revisions
│   │   └── tests/{unit,integration,api}/
│   ├── core/
│   │   ├── pyproject.toml, Dockerfile, manage.py
│   │   ├── src/musicbox_core/
│   │   │   ├── config/           settings/{base,prod,test}.py, urls.py, wsgi.py, celery.py
│   │   │   └── apps/             platform, users, catalog, social, ratings, reviews, diary,
│   │   │                         posts, interactions, profiles, feed, moderation
│   │   │                         (each: models.py, services.py, selectors.py, policies.py,
│   │   │                          events.py, api/{views,serializers,urls}.py, tasks.py, migrations/)
│   │   ├── fixtures/catalog/     recorded MusicBrainz JSON (CC0), fixture manifest + attribution
│   │   └── tests/{unit,integration,api,contracts}/
│   └── notification/
│       ├── pyproject.toml, Dockerfile
│       ├── src/notifier/         app.py, bootstrap.py, settings.py,
│       │                         inbox/ (consumer.py, registry.py, handlers.py),
│       │                         notifications/ (rules.py, model.py, repository.py, http.py),
│       │                         snapshots/ (repository.py, handlers.py), channels/email.py (Could)
│       └── tests/
├── frontend/
│   ├── package.json, vite.config.ts, jest.config.ts, tsconfig.json, Dockerfile
│   ├── .storybook/
│   └── src/
│       ├── app/                  store.ts, router.tsx, providers, layout
│       ├── api/                  generated: identityApi.ts, coreApi.ts, notificationApi.ts + baseQuery.ts (refresh)
│       ├── features/             auth, profile, catalog, ratings, reviews, diary, posts, feed,
│       │                         interactions, notifications, admin (components, hooks, pages, *.stories.tsx, *.test.tsx)
│       └── shared/               ui (Button, StarRating, Dialog, Skeleton, EmptyState, ErrorState…), tokens.css, utils
├── gateway/                      nginx.conf (templated), Dockerfile (builds the SPA, prod stage)
├── contracts/
│   ├── openapi/                  identity.json, core.json, notification.json (generated, committed)
│   └── events/                   *.v1.schema.json (exported from musicbox-common)
├── e2e/                          Playwright tests + fixtures, axe checks
├── load/                         k6 scripts (LP‑1, LP‑2), D‑1 generator entry point
├── tools/                        record_fixtures.py, env_check.py
└── docs/                         requirements, permission matrix, backlog, architecture, ADRs, diagrams, …
```

Notes: there's one `pyproject.toml` per service, so each container contains only its own dependencies. `musicbox-common` is a Poetry path dependency. Frontend feature folders mirror the backend capability areas.

*As implemented (2026-12-02):* the tree above is the plan. The repository differs in these places:

- `compose.dev.yaml` has no Vite service; the SPA dev server runs on the host (`README.md`). `gateway/nginx.conf` is not templated, and the SPA is built in `gateway/Dockerfile`; `frontend/` has no Dockerfile.
- `packages/musicbox-common` also has `ids.py`, `redis_client.py` and `benchmark.py`.
- Identity: `kernel/` holds `uow.py`, `clock.py`, `db.py`, `outbox.py`, `media.py`, `ports.py` (no `ids.py` or `errors.py`); `avatars/` adds `rules.py`; `administration/` holds `handlers.py`, `http.py`, `model.py`, `demo.py`, `benchmark.py` (no `commands.py` or `queries.py`).
- Core: `config/settings/` holds `base.py`, `test.py`, `typecheck.py` (no `prod.py`); there is a thirteenth app, `demo`; not every app has `policies.py`, `events.py` or `tasks.py`, and `profiles` has no models; account erasure is in per‑app `erasure.py` files; tests are `tests/{unit,integration,api}` (no `contracts/` folder).
- Notification: modules are packages with one `__init__.py` each (`inbox`, `notifications`, `snapshots`, `content`) plus top‑level `app.py`, `api.py`, `auth.py`, `db.py`, `bootstrap.py`, `settings.py`, `benchmark.py`; `channels/` is empty (no `email.py`).
- `load/` holds only a README (k6 not implemented); the D‑1 generator is `make d1` with per‑service commands. `tools/` holds `smoke_api.py`, `export_openapi.py`, `record_fixtures.py`, `generate_dev_fixtures.py`, `seed_snapshot.py`, `check_coverage.py` and `check_service_isolation.py` (no `env_check.py`).

---

## 3. Important Interfaces and Dependencies

### 3.1 Shared library (`musicbox-common`)

| Module | Public interface (Python) | Used by |
|---|---|---|
| `auth` | `JwksClient.get_key(kid)`, `TokenVerifier.verify(token) -> AccessClaims`, `AuthStateReader.ensure_active(claims)`, `Principal`, `Permission` enum, `ROLE_PERMISSIONS`, `require(permission)` | Core, Notification (Identity uses the verifier for its own protected endpoints) |
| `events` | `Envelope`, payload models (`UserRegisteredV1`, …), `routing_key(event_type)`, `to_json_schema()` | all |
| `errors` | `AppError` hierarchy with `code`, `Problem` model, `ErrorCode` enum | all |
| `pagination` | `Cursor(t, id).encode()`, `Cursor.decode(s)` (raises `AppError(validation_error)`) | Core, Notification |
| `logging` | `configure(service)`, `request_id` context variable, ASGI/WSGI middleware | all |

### 3.2 Ports inside the services

| Service | Port (Protocol) | Adapters |
|---|---|---|
| Identity | `AccountRepository`, `RefreshTokenStore`, `UnitOfWork` | SQLAlchemy |
| Identity | `PasswordHasher` | Argon2id |
| Identity | `TokenSigner` (+ key store) | EdDSA keys in a volume |
| Identity | `AuthStateWriter`, `LoginThrottle` | Redis db0 / db3 |
| Identity | `AvatarStorage` | local volume; S3 (Could) |
| Identity | `Outbox` + `EventPublisher` | SQL table + aio‑pika relay |
| Core | `MetadataProvider` (`search_release_groups`, `get_release_group`, `browse_artist_release_groups`) | MusicBrainz (httpx), Fixture |
| Core | `RateLimiter.acquire(timeout_s)`, `CircuitBreaker` | Redis db2 |
| Core | `SearchCache` | Redis db2 |
| Core | `DomainEventBus` (in‑process, synchronous, inside the transaction) | simple registry in `platform` |
| Core | `Outbox` | Django model + Celery relay |
| Notification | `NotificationRepository`, `SnapshotRepository`, `ProcessedEvents` | PyMongo Async |
| Notification | `EmailSender` (Could; *2026‑12‑02: target scope; 2026‑12‑04: implemented, off by default*) | ~~SMTP → Mailpit (demo) or an external SMTP server (settings)~~ *2026‑12‑03:* SMTP with TLS → Amazon SES (settings, off by default); a fake for tests |

### 3.3 Contracts between deployable parts

| Contract | Producer → consumer | Defined in | Checked by |
|---|---|---|---|
| REST APIs | services → SPA | `api-design.md` §4 → generated OpenAPI | CI diff check (NFR‑075); generated RTK Query clients fail to compile on breaking changes |
| Events | Identity/Core → Core/Notification | `api-design.md` §6 → JSON Schemas | Consumer contract tests (B‑48) |
| JWKS + claims | Identity → all | ADR‑0005 | `musicbox-common` tests |
| Redis key schema (below) | Identity writes `auth:*`; others read | this table | integration tests |

| Redis DB | Key | Type / TTL | Writer → reader |
|---|---|---|---|
| 0 | `auth:deny:jti:{jti}` | string, TTL = remaining token lifetime | Identity → all |
| 0 | `auth:user:{user_id}` | hash `{revoked_before, status}`, TTL 16 min | Identity → all |
| 1 | Celery broker/results | — | Core |
| 2 | `mb:slot` | string, `PX 1000` | Core (API + worker) |
| 2 | `mb:cb:failures`, `mb:cb:open_until` | counters, TTL 60 s | Core |
| 2 | `mbsearch:{sha1(query)}` | JSON, TTL 24 h | Core |
| 2 | `mb:refresh:{mbid}` | dedupe flag, TTL 10 min | Core |
| 3 | `login:fail:{sha1(identifier)}:{ip}`, `register:ip:{ip}` | counters, TTL 15 min / 1 h | Identity |

### 3.4 Dependency rules (enforced by import‑linter, NFR‑029)

- Identity: inside a slice, `model` ← `commands/handlers` ← adapters (`sql`, `http`, …). Slices import other slices only through their `handlers`/`queries`. Nothing imports `http` modules. `kernel` imports no slice.
- Core: the app layer graph in `architecture.md` §3 (`diagrams/02-backend-modules.mmd`). Apps import other apps only via `services`/`selectors`. Content apps never import `feed`.
- No service imports another service's package. Only `musicbox-common` is shared.

---

## 4. Implementation Order

<!-- include: diagrams/10-implementation-order.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — implementation order and dependencies (backlog IDs)
flowchart TB
    b00["B-00 reuse authorization gate<br/>(parallel)"]
    b01["B-01 monorepo + tooling"] --> b02["B-02 Compose + datastores"]
    b01 --> b03["B-03 CI + migrations"]
    b01 --> b46["B-46 musicbox-common"]
    b02 --> b47["B-47 gateway"]
    b46 --> b04["B-04 service shells: settings, errors, logging"]
    b04 --> b05["B-05 Identity accounts"]
    b05 --> b06["B-06 Identity sessions + JWKS + auth state"]
    b06 --> b07["B-07 RBAC + permission harness"]
    b04 --> b48["B-48 outbox / inbox / topology"]
    b48 --> b49["B-49 user projections"]
    b06 --> b49
    b49 --> b11["B-11 follows"]
    b11 --> b51["B-51 Notification service: FOLLOW"]
    b51 --> chk{{"End-of-M1 checkpoint<br/>vertical slice timed"}}
    b07 --> b08["B-08 bootstrap admin"]
    b07 --> b09["B-09 accounts/profile endpoints"]
    b09 --> b10["B-10 avatars"]

    chk --> b12["B-12 catalog model"] --> b13["B-13 MusicBrainz adapter"]
    b12 --> b14["B-14 offline fixtures"]
    b13 --> b15["B-15 album search"]
    b14 --> b15
    b15 --> b16["B-16 album page + import"]
    b16 --> b19["B-19 ratings"] --> b20["B-20 reviews"]
    b19 --> b21["B-21 diary"]
    chk --> b23["B-23 posts"]
    b20 --> b25["B-25 comments"]
    b23 --> b25
    b25 --> b24["B-24 likes"]
    b24 --> b29["B-29/B-30 notification rules + API"]
    b25 --> b29
    b20 --> b27["B-27 feed"]
    b21 --> b27
    b23 --> b27
    b24 --> b27
    b27 --> b28["B-28 explore feed"]
    b27 --> b26["B-26 moderation + blocks"]

    b06 --> b32["B-32 frontend skeleton (starts after M1)"]
    b32 --> fe["B-33..B-39 screens per backend milestone"]
    b27 --> b40["B-40 seed + D-1 generator"]
    b40 --> b42["B-42 load tests"]
    fe --> b41["B-41 E2E"]
    b41 --> b45["B-45 docs + clean-machine check"]
```
<!-- end include -->

| Step | Milestone | Backlog | Why this order |
|---|---|---|---|
| 1 | M0 (parallel) | B‑00 | The supervisor answer takes time; start it first |
| 2 | M1 | B‑01, B‑02, B‑03, B‑47 | Infrastructure first; proves 11 containers fit the laptop (R7) |
| 3 | M1 | B‑46, B‑04 | Everything else imports the shared library |
| 4 | M1 | B‑05, B‑06, B‑07 | Every endpoint needs authentication and the permission harness |
| 5 | M1 | B‑48, B‑49, B‑11, B‑51 | **Vertical slice** across all three services → **checkpoint** |
| 6 | M1 | B‑08, B‑09, B‑10; start B‑32 | Remaining account features; the frontend skeleton can now authenticate |
| 7 | M2 | B‑12 → B‑13 ∥ B‑14 → B‑15 → B‑16 → B‑18 | Catalog before anything that references albums. Offline fixtures in parallel with the live adapter |
| 8 | M3 | B‑19 → B‑20 ∥ B‑21 → B‑22 | Ratings first, because reviews and the diary set ratings |
| 9 | M4 | B‑23 → B‑25 → B‑24 → B‑26 | Comments before likes (comment likes); moderation after all content types exist |
| 10 | M5 | B‑27 → B‑28; B‑29 → B‑30 | The feed needs every source; notification rules need all events |
| 11 | M6 | B‑33…B‑38 (each right after its backend), B‑39 | Integration problems surface early |
| 12 | M7 | B‑40 → B‑42; B‑41 → B‑52; B‑43, B‑45 | Evaluation needs the complete system |

---

## 5. Updated Plan Summary

Details are in `backlog.md` v0.2. Changes caused by the architecture:

| Change | Items |
|---|---|
| New microservice infrastructure | B‑46 shared library, B‑47 gateway, B‑48 messaging spine, B‑49 projections, B‑51 Notification skeleton, B‑52 distributed scenarios |
| Resized | B‑02 M → L; B‑04 M → S |
| Re‑assigned to services | B‑09 and B‑26 span Identity + Core; B‑29/B‑30 moved to Notification |
| Raised to Must (thesis commitments) | B‑10 avatars, B‑28 explore/global feed |
| Deferred up front | ~~B‑17, B‑31,~~ favourites, replies, content‑owner comment deletion, role change, links, genre browsing. *2026‑12‑02:* B‑17 and B‑31 (and new B‑53) are target‑mandatory (§9); *2026‑12‑04:* implemented |
| New checkpoint | End of M1 (backlog §4) |

---

## 6. Phase 2 Documents Changed in Phase 3

Applied on 2026‑10‑18. Each document has a change log entry.

| Document | Changes |
|---|---|
| `requirements.md` → v0.2 | A‑02; NFR‑002, NFR‑007, NFR‑023, NFR‑026, NFR‑029, NFR‑030, NFR‑031, NFR‑073, NFR‑079, NFR‑080; new NFR‑081, NFR‑082; DR‑44, DR‑70; US‑006 and FR‑008 → Must; US‑031 and FR‑045 → Must; US‑009 AC1; US‑014 AC5; US‑036 AC1; US‑039 AC1; PD‑04, PD‑11, PD‑13 decided; counts updated |
| `permission-matrix.md` → v0.2 | New §7 "Enforcement location" (which service checks which rows); M02 split between services |
| `backlog.md` → v0.2 | See §5 above |

---

## 7. Effort and Schedule

From `backlog.md` §6: **≈ 88.5 days (lower bounds) to ≈ 117 days (midpoints)**, against an assumed capacity of ≈ 85–95 days (A‑01, **unconfirmed**). A modular monolith would come to ≈ 79–104 days. The decision rule is the end‑of‑M1 checkpoint (backlog §4). If your capacity is ≤ 90 days, discuss the fallback with the supervisor at the start of Phase 4.

---

*Historical estimate:* the figures above are the Phase 3 manual-effort estimates. No actual effort log has been recorded, so they cannot yet be compared with the real development time.

## 8. Phase 4 — First Implementation Tasks (historical plan)

*Status note (2026-12-01):* this was the plan before implementation started; the heading previously read "not started". The code now covers M1–M5 and B-32–B-37 (see `backlog.md` §2). The output named in P4-02 (`docs/evaluation/baseline.md`) was not produced, and the P4-00 answers and P4-08 checkpoint decision are not recorded.

| # | Task | Done when | Backlog |
|---|---|---|---|
| P4‑00 | Send the supervisor message (`diploma-alignment.md` §5); **confirm your real capacity** | Answers recorded in an ADR / A‑01 updated | B‑00 |
| P4‑01 | Create `musicbox2/` with the §2 structure, tooling configs, pinned versions and lockfiles; move `docs/` | `make lint` passes on the empty skeleton | B‑01 |
| P4‑02 | Compose with the 5 datastores, gateway and "hello" endpoints for the three services and the worker/consumer; measure RAM and start‑up | `docker compose up` all healthy; numbers in `docs/evaluation/baseline.md` | B‑02, B‑47 |
| P4‑03 | `musicbox-common` (errors, logging, cursor, envelope, verifier, auth‑state reader) with tests | ≥ 90 % coverage of the package | B‑46, B‑04 |
| P4‑04 | CI pipeline with the three service jobs and migration‑drift checks | Green on the skeleton | B‑03 |
| P4‑05 | Identity accounts + sessions (register, login, refresh, logout, JWKS, Redis auth state) | US‑001…003 acceptance tests pass | B‑05, B‑06 |
| P4‑06 | Messaging spine + projections + follow + Notification skeleton: **the vertical slice** | Register → follow → FOLLOW notification passes end to end; event latency measured | B‑48, B‑49, B‑11, B‑51 |
| P4‑07 | Permission‑test harness with the first rows (P01, P08, P09, S01) | Harness in CI | B‑07 |
| P4‑08 | **End‑of‑M1 checkpoint** | Decision recorded (continue / reduce / fallback) | backlog §4 |

---

## 9. Target‑Scope Additions (planned 2026‑12‑02, implemented 2026‑12‑04)

*Added after the author's decision to make user search, the artist page and the new‑follower email mandatory for the target version.* *Update (2026‑12‑04):* steps 2–4 are implemented and tested (step 4 with a fake sender and a local SMTP stub, disabled by default); the manual SES sandbox demonstration of step 4 and the open decisions of step 1 remain. Step 5 was done for the application documents only; the thesis text is not changed. Results: `evaluation/target-scope-2026-12-04.md`. *Original note:* none of this was implemented when the section was written. Code changes are a separate later task; this section only records the plan. Design, acceptance criteria, tests and open questions: `planned-features.md`.

| Step | Backlog | Work | Depends on |
|---|---|---|---|
| 1 | — | Author decisions EQ‑2, EQ‑5…EQ‑10, SQ‑1, SQ‑2, AQ‑1, AQ‑2 (`planned-features.md`; EQ‑1, EQ‑3, EQ‑4 settled 2026‑12‑03). *Done 2026‑12‑08* | — |
| 4a | B‑54 | *(added 2026‑12‑08; done 2026‑12‑09)* Email opt‑out: Notification setting and own‑user endpoint, sender skip rule `recipient_opted_out`, Settings toggle, tests, contracts (`planned-features.md` §1.10) | B‑53 |
| 2 | B‑31 | Core `GET /users?q=` + `display_name` index migration + tests; contracts; People tab on `/search`; browser test | B‑09, B‑33, B‑34 (done) |
| 3 | B‑17 | Core `GET /artists/{id}` + `join_phrase` on album artists + tests; contracts; `/artists/:artistId` page and linked album credit; browser test | B‑16, B‑34 (done) |
| 4 | B‑53 | `musicbox-common` event and schema → Identity outbox row, anonymisation, backfill CLI → Notification binding, contacts, jobs, `EmailSender` port + SMTP adapter, sender task, settings → ~~Compose `mailpit` and~~ `.env.example` → tests with a fake sender ~~and one Mailpit end‑to‑end check~~. *Revised 2026‑12‑03:* SES SMTP adapter with TLS, allow‑list and minimum send interval; `.env.example` keys empty and disabled; README SES section; no Compose change; tests with a fake sender and a local SMTP stub, including the planned resend‑window test (SES accepted, process stopped before `sent`, restart; asserts a possible second send, not exactly‑once); then a manual SES sandbox demonstration (author's AWS setup, recorded separately: accepted by SES vs seen in the mailbox) | B‑11, B‑51 (done); step 1 |
| 5 | B‑45 | Synchronisation checklist (`planned-features.md` §6): code, tests, contracts, docs, evaluation records, thesis | 2–4 |

Steps 2–4 are independent and can be done in any order; the order above starts with the smallest risk. Each step ends with `make lint`, the affected test suites, `make contracts-check` and a recorded result with its commit.

