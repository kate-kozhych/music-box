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
4. **Independent authorship.** Legacy code isn't opened while implementing, and the style differs on purpose (§6).
5. **Simplest thing that meets the requirement.** The removable complexity list (`architecture.md` §10.2) is the first lever, before any Must is cut.

---

## 2. Monorepo Structure **[D]**

Location: a **new** folder outside the legacy repositories, **[C]** `~/PycharmProjects/music-project/musicbox/` (new Git history; decided at P4‑01, replaces the earlier assumption `~/PycharmProjects/musicbox2`). It is a sibling of the legacy repositories, never inside them. The Phase 2/3 `docs/` folder was moved into it at P4‑01. `LEGACY.md` stays outside, with the legacy repositories, and is referenced only (L§7.5).

```
musicbox/
├── README.md                     quick start, demo accounts, troubleshooting
├── compose.yaml                  default: prod targets, offline catalog
├── compose.dev.yaml              dev override: bind mounts, autoreload, Vite, exposed DB ports
├── .env.example                  every variable, commented; prefixes IDENTITY_, CORE_, NOTIF_, GW_
├── Makefile                      up, down, reset, seed, lint, test, test-e2e, load-test, similarity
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
├── tools/                        record_fixtures.py, similarity_check.sh, env_check.py
└── docs/                         requirements, permission matrix, backlog, architecture, ADRs, diagrams, …
```

Notes: there's one `pyproject.toml` per service, so each container contains only its own dependencies. `musicbox-common` is a Poetry path dependency. Frontend feature folders mirror the backend capability areas.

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
| Notification | `EmailSender` (Could) | SMTP → Mailpit |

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
    b53["B-53 similarity check<br/>(removed from scope 2026-12-02)"]
```
<!-- end include -->

| Step | Milestone | Backlog | Why this order |
|---|---|---|---|
| 1 | M0 (parallel) | B‑00 | The permission answer and the supervisor answer take time; start them first |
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
| 12 | M7 | B‑40 → B‑42; B‑41 → B‑52; B‑43, B‑44, B‑45; B‑53 each milestone | Evaluation needs the complete system |

---

## 5. Updated Plan Summary

Details are in `backlog.md` v0.2. Changes caused by the architecture:

| Change | Items |
|---|---|
| New microservice infrastructure | B‑46 shared library, B‑47 gateway, B‑48 messaging spine, B‑49 projections, B‑51 Notification skeleton, B‑52 distributed scenarios |
| New control against legacy similarity | B‑53 |
| Resized | B‑02 M → L; B‑04 M → S |
| Re‑assigned to services | B‑09 and B‑26 span Identity + Core; B‑29/B‑30 moved to Notification |
| Raised to Must (thesis commitments) | B‑10 avatars, B‑28 explore/global feed |
| Deferred up front | B‑17, B‑31, favourites, replies, content‑owner comment deletion, role change, links, genre browsing |
| New checkpoint | End of M1 (backlog §4) |

---

## 6. Legacy Reuse Decisions and Differentiation

### 6.1 Reuse decisions in the chosen architecture

`requirements.md` §10.3 remains authoritative per feature. In short:

| Legacy area | Decision | Condition |
|---|---|---|
| User Service identity code (LR‑01…03, 05, 07, 10, 11, 13, 27) | **Behaviour preserved, code reimplemented** (IND‑L). Technically the best adaptation candidate | Code adaptation only after a positive B‑00 answer, and then still re‑shaped into the new structure (§6.2) |
| Musicbox service (LR‑15…23) | **Reimplement independently** regardless of permission | Page‑centric model, logic in views, broken likes, Django 4.2 |
| Notification service (LR‑24…26) | **Redesigned as an in‑app notification service** and reimplemented | Legacy consumer threading, missing retries, SES dependency |
| Removed | Pages, page images/tags, groups, MODERATOR, internal email endpoint, page blocking + auto‑unblock, mandatory S3/SES, phone number | — |

### 6.2 Making the new code clearly different from the legacy code

The service split resembles the legacy system, and the author is the same person, so similarity could happen unintentionally. The new code differs **by design, not by cosmetic renaming**. Every difference below is also a technical improvement, so none of it is "disguising".

| Aspect | Legacy (LEGACY.md) | Musicbox 2.0 |
|---|---|---|
| Repositories | 3 repositories; code only on `develop` | One new monorepo with its own history |
| Identity layout | Layers by type (`domain/ application/ infrastructure/ presentation/`), one `UseCase` class with `execute()` per action | **Vertical slices** (`accounts`, `sessions`, `avatars`, `administration`). Commands as dataclasses, handlers as functions, ports as `typing.Protocol`, one composition root |
| Transactions | Repositories `commit()` inside each method | Explicit **Unit of Work**; one commit per command, including the outbox row |
| Tokens | HS256 JWT access **and** refresh (python‑jose); Redis blacklist of refresh `jti` | EdDSA access JWT (PyJWT) + JWKS; **opaque** refresh tokens hashed in PostgreSQL with families and reuse detection; Redis per‑user revocation timestamp |
| Passwords | bcrypt | Argon2id |
| Error handling | Domain exceptions mapped to HTTP inside each router | Central RFC 9457 handler and a shared error‑code catalogue |
| API surface | `/auth/signup`, `/user/me`, `/user/{id}`, `/page/…`, `/post/…`, `/feed/` | `/api/v1/auth/register`, `/api/v1/account`, `/api/v1/users/{username}`, `/api/v1/albums/…`, `/api/v1/feed`, … (`api-design.md`) |
| Core structure | DRF generic views with business logic; `pages`, `posts`, `tags` apps | services/selectors/policies per app; 12 apps around the music domain; thin views with separate input/output serializers |
| Data model | Page‑centric; string user IDs; integer like user IDs; free tags | User‑centric with a projection and real FKs; per‑type like tables; activity table; binary UUIDv7; MusicBrainz genres |
| Messaging | pika connection per Celery task; undeclared queues; two blocking consumer threads; one shared Mongo session | Transactional outbox + relay with `SKIP LOCKED`; topic exchange; consumer‑declared quorum queues with DLX; single asyncio consumer; idempotency by `event_id` |
| Notification storage | One collection for all message types; replica‑set transactions; email‑oriented | Per‑recipient notification documents with a unique `dedupe_key`; no transactions; in‑app read state |
| Configuration names | `POSTGRES_*`, `RABBITMQ_*`, `JWT_SECRET_KEY`, `user_service_network`, fixed container names | `IDENTITY_*`, `CORE_*`, `NOTIF_*`, `GW_*`; networks `edge`/`backend`; no fixed container names; new queue names |
| Compose | Three projects joined through an external network; `sleep 30` | One project, health‑gated start, migrate/seed jobs |
| Tests | Tests drop tables on the main DB; ad‑hoc fakes | factory_boy, per‑test transactions on dedicated test databases, permission‑matrix harness, respx fixtures, Playwright E2E |

### 6.3 Process controls (B‑53, proposed NFR‑083)

*Scope change (2026-12-02): the author removed the similarity check (item 2–3, B‑53) and the legacy comparison (B‑44). No `similarity-*.md` report exists. Item 1 (legacy repositories are never opened) still applies.*

1. Legacy repositories aren't opened while writing new code. Requirements, ADRs and this plan are the only inputs.
2. **Similarity check at the end of each milestone:** `git archive develop` from each legacy repository into a temporary folder **outside** both repositories. This is read‑only and leaves the legacy working trees unchanged. Then run `jscpd --min-tokens 50` across the new `services/` and the export, and delete the export afterwards. **Target: 0 cross‑repository clones**, excluding files generated by framework tools (Django/Alembic templates, `manage.py`, lockfiles), which are listed with a justification.
3. The results (number of clones, files compared) are stored in `docs/evaluation/similarity-<milestone>.md` and summarised in the thesis as evidence of independent implementation.
4. Commit history in small steps shows incremental authorship.
5. If B‑00 grants permission later, adapted parts are recorded in a NOTICE file and excluded from the check, with a reference to the permission.

---

## 7. Phase 2 Documents Changed in Phase 3

Applied on 2026‑10‑18. Each document has a change log entry.

| Document | Changes |
|---|---|
| `requirements.md` → v0.2 | A‑02; NFR‑002, NFR‑007, NFR‑023, NFR‑026, NFR‑029, NFR‑030, NFR‑031, NFR‑073, NFR‑079, NFR‑080; new NFR‑081, NFR‑082, NFR‑083; DR‑44, DR‑70; US‑006 and FR‑008 → Must; US‑031 and FR‑045 → Must; US‑009 AC1; US‑014 AC5; US‑036 AC1; US‑039 AC1; PD‑04, PD‑11, PD‑13 decided; LR‑19, LR‑24, LR‑25 updated; counts updated |
| `permission-matrix.md` → v0.2 | New §7 "Enforcement location" (which service checks which rows); M02 split between services |
| `backlog.md` → v0.2 | See §5 above |
| `LEGACY.md` | **Unchanged.** Its §8.2 recommendation (modular monolith) is superseded by ADR‑0001 |

---

## 8. Effort and Schedule

From `backlog.md` §6: **≈ 88.5 days (lower bounds) to ≈ 117 days (midpoints)**, against an assumed capacity of ≈ 85–95 days (A‑01, **unconfirmed**). A modular monolith would come to ≈ 79–104 days. The decision rule is the end‑of‑M1 checkpoint (backlog §4). If your capacity is ≤ 90 days, discuss the fallback with the supervisor at the start of Phase 4.

---

*Historical estimate:* the figures above are the Phase 3 manual-effort estimates. No actual effort log has been recorded, so they cannot yet be compared with the real development time.

## 9. Phase 4 — First Implementation Tasks (historical plan)

*Status note (2026-12-01):* this was the plan before implementation started; the heading previously read "not started". The code now covers M1–M5 and B-32–B-37 (see `backlog.md` §2). The outputs named in P4-02 (`docs/evaluation/baseline.md`) and P4-07 (`similarity-M1.md`) were not produced, and the P4-00 answers and P4-08 checkpoint decision are not recorded.

| # | Task | Done when | Backlog |
|---|---|---|---|
| P4‑00 | Send the supervisor message (`diploma-alignment.md` §5) and the OQ‑01 question to the former employer; **confirm your real capacity** | Answers recorded in an ADR / A‑01 updated | B‑00 |
| P4‑01 | Create `musicbox2/` with the §2 structure, tooling configs, pinned versions and lockfiles; move `docs/` | `make lint` passes on the empty skeleton | B‑01 |
| P4‑02 | Compose with the 5 datastores, gateway and "hello" endpoints for the three services and the worker/consumer; measure RAM and start‑up | `docker compose up` all healthy; numbers in `docs/evaluation/baseline.md` | B‑02, B‑47 |
| P4‑03 | `musicbox-common` (errors, logging, cursor, envelope, verifier, auth‑state reader) with tests | ≥ 90 % coverage of the package | B‑46, B‑04 |
| P4‑04 | CI pipeline with the three service jobs and migration‑drift checks | Green on the skeleton | B‑03 |
| P4‑05 | Identity accounts + sessions (register, login, refresh, logout, JWKS, Redis auth state) | US‑001…003 acceptance tests pass | B‑05, B‑06 |
| P4‑06 | Messaging spine + projections + follow + Notification skeleton: **the vertical slice** | Register → follow → FOLLOW notification passes end to end; event latency measured | B‑48, B‑49, B‑11, B‑51 |
| P4‑07 | Permission‑test harness with the first rows (P01, P08, P09, S01) + the first similarity check | Harness in CI; `similarity-M1.md` | B‑07, B‑53 |
| P4‑08 | **End‑of‑M1 checkpoint** | Decision recorded (continue / reduce / fallback) | backlog §4 |
