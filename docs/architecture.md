# Musicbox 2.0 — Architecture

| Item | Value |
|---|---|
| Version / status | 0.3 — Phase 3 rationale with backend M1–M5 implemented. See `backend-handoff.md` for current scope, evidence and limits. *2026-12-01:* frontend B‑32…B‑37 on `main` (B‑33…B‑37 merged as `948c298`), ~~B‑38 on an unmerged branch; B‑39 and evaluation remain (`backlog.md` §2)~~ *Update 2026-12-02:* B‑38…B‑41 and the acceptance documents were merged into `main` (`8713d1d`, `4e4ab10`, `b4b2569`, then `31440ae`); B‑42 (k6), B‑43 and the propagation measurements remain. Code‑to‑document corrections of that date: `documentation-reconciliation.md` |
| Date | 2026‑10‑18 |
| Inputs | `Praca dyplomowa.docx` (submitted topic), `requirements.md`, `permission-matrix.md`, `backlog.md` |
| Document map | **This file:** architecture, diagrams, responsibilities, communication · `tech-stack.md`: technologies and reasons · `database-design.md`: entities, constraints, ER diagrams · `api-design.md`: REST endpoints and event contracts · `implementation-plan.md`: repository structure, interfaces, order, risks · `adr/`: decision records · `diagrams/`: editable Mermaid sources · `diploma-alignment.md`: thesis commitments |

**Marking.** **[C]** confirmed by a source document · **[D]** design decision proposed here (reasons in an ADR) · **[A]** assumption to verify. Requirement IDs (FR/US/NFR/DR/PD/OQ/LR/B) refer to the Phase 2 documents.

---

## 1. Decisions at a Glance

| Topic | Decision | Where |
|---|---|---|
| Architecture style | **Three coarse‑grained microservices**: Identity, Musicbox Core, Notification. Plus an Nginx gateway and a React SPA. Core is internally modular | ADR‑0001 |
| Technologies | The stack named in the thesis, on supported versions (Django 5.2 LTS/DRF/Celery, FastAPI, MySQL 8.4, PostgreSQL 17, MongoDB 8, Redis, RabbitMQ 4, React 19 + TS + Vite + RTK Query) | `tech-stack.md`, ADR‑0002 |
| Data | Database per service; projections for cross‑service data | `database-design.md`, ADR‑0003 |
| Communication | Browser → gateway → service (REST). Service → service only through RabbitMQ events (outbox, idempotent consumers, DLQ) | §4, ADR‑0004 |
| Auth | EdDSA access JWT (15 min) + opaque rotating refresh token (HttpOnly cookie); Redis JTI deny‑list + per‑user revocation; RBAC + ownership policies | §5, ADR‑0005 |
| Music metadata | MusicBrainz adapter, global 1 req/s limiter, persisted catalog, **offline fixtures by default** | §6, ADR‑0006 |
| Feed | Activity table written in the content transaction; keyset pagination | §7, ADR‑0007 |
| Deployment | One Compose project, prod targets by default, a dev override | §8, ADR‑0008 |

---

## 2. System Architecture — C4 Container Diagram

Source: `diagrams/01-c4-container.mmd`.

<!-- include: diagrams/01-c4-container.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — C4 level 2 (container) diagram
%% Source of truth for docs/architecture.md §2. Edit here, then copy into the docs.
%% Revised 2026-12-02: Celery enqueue from core-api and core-consumer through Redis db1; JWKS fetched lazily, not at start-up.
%% Revised 2026-12-02 (target scope): Mailpit and the SMTP arrow are planned, not implemented (docs/planned-features.md).
%% Revised 2026-12-03 (target scope): Mailpit replaced by Amazon SES (external, optional, SMTP over TLS); still planned, not implemented.
%% Revised 2026-12-04: the SES SMTP channel is implemented, disabled by default; the real SES demonstration has not been run.
flowchart TB
    guest(["Guest / User / Admin<br/>[Person, web browser]"])
    mb[("MusicBrainz API<br/>[External system]<br/>music metadata, 1 req/s")]
    caa[("Cover Art Archive<br/>[External system]<br/>album artwork URLs")]
    ses[("Amazon SES SMTP<br/>[External system, optional,<br/>off by default]<br/>new-follower email, sandbox,<br/>one allowed recipient")]

    subgraph sys["Musicbox 2.0 — one Docker Compose project"]
        direction TB
        gw["Gateway<br/>[Container: Nginx]<br/>SPA hosting, /api routing,<br/>/media, security headers, request ID"]
        spa["Web SPA<br/>[Container: React + TypeScript, built by Vite,<br/>served by the gateway]"]

        subgraph idb["Identity Service boundary"]
            id["Identity API<br/>[Container: FastAPI]<br/>accounts, sessions, avatars,<br/>user administration, JWKS, outbox relay"]
            pg[("Identity DB<br/>[PostgreSQL 17]")]
        end

        subgraph coreb["Musicbox Core Service boundary"]
            capi["Core API<br/>[Container: Django + DRF]<br/>catalog, ratings, reviews, diary,<br/>posts, interactions, follows, feed, moderation"]
            cwk["Core worker<br/>[Container: Celery worker + beat]<br/>outbox relay, catalog refresh,<br/>stats rebuild, deletion cleanup"]
            ccon["Core consumer<br/>[Container: Django command]<br/>handles identity.user.* events"]
            my[("Core DB<br/>[MySQL 8.4]")]
        end

        subgraph ntb["Notification Service boundary"]
            nt["Notification API + consumer<br/>[Container: FastAPI + aio-pika]<br/>in-app notifications"]
            mg[("Notification DB<br/>[MongoDB 8]")]
        end

        redis[("Redis<br/>[Container]<br/>db0 auth state · db1 Celery broker<br/>db2 cache + MB limiter · db3 login throttle")]
        mq{{"RabbitMQ<br/>[Container]<br/>exchange musicbox.events"}}
    end

    guest -->|"HTTP :8080"| gw
    gw -->|"static files"| spa
    gw -->|"/api/v1/auth, /account, /admin/users"| id
    gw -->|"/api/v1/notifications"| nt
    gw -->|"other /api/v1/*"| capi

    id --> pg
    capi --> my
    cwk --> my
    ccon --> my
    nt --> mg

    id -->|"writes auth:*"| redis
    capi -->|"reads auth:*, cache, limiter,<br/>enqueues Celery tasks"| redis
    nt -->|"reads auth:*"| redis
    cwk -->|"broker, limiter"| redis
    ccon -->|"enqueues erasure tasks"| redis

    id -->|"publishes identity.user.*"| mq
    cwk -->|"publishes core.*"| mq
    mq -->|"identity.user.*"| ccon
    mq -->|"identity.user.*, core.*"| nt

    capi -.->|"JWKS on first use, cached 1 h"| id
    nt -.->|"JWKS on first use, cached 1 h"| id

    capi -->|"search / lookup, rate-limited"| mb
    cwk -->|"lazy refresh, rate-limited"| mb
    guest -->|"loads images"| caa
    nt -.->|"SMTP + TLS, only when email is enabled"| ses
```
<!-- end include -->

Notes:

- **[D]** The browser loads cover art directly from the Cover Art Archive (stored URLs, DR‑26). In offline mode the SPA renders generated placeholders.
- **[D]** JWKS is the only synchronous call between services. ~~It's fetched on start‑up and on an unknown `kid`, then cached for 1 h. It isn't on the request path.~~
- *As implemented (2026-12-02):* `musicbox_common.auth.JwksClient` fetches nothing at start‑up. The first bearer token verified by a process triggers the fetch, so it happens on that request's path, once per process (each of Core's three gunicorn workers and the Notification process). Keys are kept in memory and reused for 1 h. After 1 h, or for an unknown `kid`, the client fetches again, at most once per 10 s counted from the last **successful** fetch (3 s timeout, one fetch at a time per process). A failed fetch keeps the old keys and does not advance that timestamp, so while Identity is unreachable each request that needs a fetch tries again. With no key for the token's `kid` the request gets `401 token_invalid`. Identity verifies its own tokens with its local key and never calls the endpoint. The 10‑second limit therefore does not bound a series of failed fetches.
- *Proposed, not decided or implemented (author's direction, 2026-12-02):* limit retries after a failed JWKS fetch (for example a minimum interval or back‑off counted from the last attempt) to improve resilience while Identity is unavailable.

---

## 3. Services and Modules

Source: `diagrams/02-backend-modules.mmd`. Solid arrows are allowed imports, enforced by import‑linter (NFR‑029). Dashed arrows are events.

<!-- include: diagrams/02-backend-modules.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — backend services and internal modules
%% Solid arrows = allowed compile-time dependency (import). Dashed arrows = asynchronous events.
%% Revised 2026-12-02: Notification content module, local-only avatar storage, deferred favourites.
%% Revised 2026-12-02 (target scope): user search, artist page and the email channel are planned, not implemented.
%% Revised 2026-12-03 (target scope): the planned email adapter targets the Amazon SES SMTP interface instead of Mailpit.
%% Revised 2026-12-04: user search, artist page and the email channel implemented (emails module, channels adapter).
flowchart LR
    subgraph common["packages/musicbox-common (library, no business rules)"]
        c_auth["auth<br/>JWKS client, token verify,<br/>Redis auth-state check, permissions"]
        c_events["events<br/>envelope, payload models"]
        c_err["errors<br/>RFC 9457 problem details"]
        c_page["pagination<br/>cursor codec"]
        c_log["logging<br/>JSON, request ID"]
    end

    subgraph identity["Identity Service — vertical slices"]
        i_kernel["kernel<br/>unit of work, clock, db, outbox,<br/>avatar URLs"]
        i_acc["accounts<br/>register, profile, password, delete"]
        i_ses["sessions<br/>login, refresh families, logout, JWKS"]
        i_av["avatars<br/>storage port: local volume<br/>(S3 adapter not implemented)"]
        i_adm["administration<br/>list, block, bootstrap<br/>(role change deferred)"]
        i_acc --> i_kernel
        i_ses --> i_kernel
        i_ses --> i_acc
        i_av --> i_acc
        i_adm --> i_acc
        i_adm --> i_ses
    end

    subgraph core["Musicbox Core Service — Django apps"]
        k_plat["platform<br/>auth adapter, RBAC, outbox/inbox,<br/>domain-event dispatcher"]
        k_users["users<br/>user projection,<br/>user search"]
        k_cat["catalog<br/>albums, artists, genres,<br/>MetadataProvider port,<br/>artist page, discover rankings"]
        k_soc["social<br/>follows"]
        k_rat["ratings<br/>ratings, album stats"]
        k_rev["reviews"]
        k_dia["diary"]
        k_post["posts"]
        k_int["interactions<br/>likes, comments"]
        k_prof["profiles<br/>public profile, counts<br/>(favourites deferred)"]
        k_feed["feed<br/>activity, home/explore"]
        k_mod["moderation<br/>hide/restore, log"]
        k_users --> k_plat
        k_cat --> k_plat
        k_soc --> k_users
        k_rat --> k_users
        k_rat --> k_cat
        k_rev --> k_rat
        k_dia --> k_rat
        k_post --> k_users
        k_post --> k_cat
        k_int --> k_post
        k_int --> k_rev
        k_prof --> k_soc
        k_prof --> k_rev
        k_prof --> k_dia
        k_prof --> k_post
        k_feed --> k_soc
        k_feed --> k_int
        k_feed --> k_dia
        k_mod --> k_int
        k_mod --> k_dia
    end

    subgraph notif["Notification Service"]
        n_inbox["inbox<br/>consumer, handler registry, dedupe"]
        n_rules["notifications<br/>recipient rules, repository"]
        n_snap["snapshots<br/>user snapshot projection"]
        n_content["content<br/>content_states: hidden / deleted markers"]
        n_api["api<br/>list, unread count, mark read"]
        n_email["emails<br/>contacts, follow email jobs,<br/>sender task (off by default)"]
        n_chan["channels<br/>email sender port,<br/>SES SMTP adapter"]
        n_inbox --> n_rules
        n_inbox --> n_snap
        n_inbox --> n_content
        n_inbox --> n_email
        n_email --> n_rules
        n_email --> n_snap
        n_email --> n_chan
        n_rules --> n_content
        n_rules --> n_snap
        n_api --> n_rules
        n_api --> n_snap
    end

    identity --> common
    core --> common
    notif --> common

    i_kernel -.->|"identity.user.*"| k_users
    i_kernel -.->|"identity.user.*"| n_snap
    i_kernel -.->|"identity.contact.*"| n_inbox
    k_plat -.->|"core.follow / like / comment / content"| n_inbox
```
<!-- end include -->

### 3.1 Responsibilities

| Service | Owns (source of truth) | Doesn't own | Main stories |
|---|---|---|---|
| **Identity** | Accounts (username, email, password hash, role, status), profile master data (display name, bio, avatar), refresh‑token families, signing keys, login throttling, user‑moderation log | Anything music or social | US‑001…003, US‑005, US‑006, US‑008, US‑009, US‑039, US‑040 |
| **Musicbox Core** | Catalog, ratings, reviews, diary, posts, comments, likes, follows, favourites, activity/feed, content moderation, **user projection** | Credentials, tokens, notifications | US‑004, US‑007, US‑010…035, US‑038 |
| **Notification** | Notifications and their read state, user snapshots. Email delivery: ~~open author decision D2 in `documentation-audit.md`~~ *2026‑12‑04: implemented, off by default* (new‑follower email only, US‑048, §12, through Amazon SES SMTP; real SES demonstration not run yet) | Content, users | US‑036, US‑037, US‑048 |
| **Gateway** | Routing, SPA hosting, `/media` files, request ID, body limits, security headers | Business logic | US‑041, NFR‑037, NFR‑072 |

The public profile (`GET /api/v1/users/{username}`) is served entirely by Core, from its projection plus its own counts. The most visited page therefore needs no cross‑service call. **[D]**

### 3.2 Module responsibilities per service

**Identity — vertical slices, each with its own domain / application / adapter layers [D]** (Clean Architecture **[C]** commitment):

| Slice | Responsibility | Key ports (Protocols) |
|---|---|---|
| `kernel` | Unit of work, clock, ID generator, outbox writer, error types | `UnitOfWork`, `Clock`, `IdGenerator`, `Outbox` |
| `accounts` | Registration, profile update, password change, account deletion | `AccountRepository`, `PasswordHasher` |
| `sessions` | Login, refresh families, logout, token issuing, JWKS, auth‑state writes | `TokenSigner`, `RefreshTokenStore`, `AuthStateWriter`, `LoginThrottle` |
| `avatars` | Avatar upload/removal | `AvatarStorage` (local volume / S3; *as implemented:* only `LocalAvatarStorage`) |
| `administration` | User list, block/unblock, admin bootstrap, moderation log. Role change is deferred (backlog B-26); the audit-log schema reserves a `role_change` action | uses `accounts` + `sessions` application services |

*As implemented (2026-12-02):* each slice is a flat package, not separate domain/application/adapter sub‑packages. A typical slice holds `model.py` (SQLAlchemy model and rules), `commands.py`, `handlers.py` (use cases), `ports.py` (Protocols), `sql.py` or `store.py` (adapters) and `http.py` (router). `kernel` holds `uow.py`, `clock.py`, `db.py`, `outbox.py`, `media.py` and `ports.py`; ID generation is `musicbox_common.ids`. `administration` also holds the demo‑seed and D‑1 commands (`demo.py`, `benchmark.py`). `bootstrap.py` is the composition root.

**Musicbox Core — Django apps (services/selectors pattern) [D]:**

| App | Responsibility |
|---|---|
| `platform` | Auth adapter (from `musicbox-common`), permissions, problem details, cursors, in‑process domain‑event dispatcher, outbox/inbox, request context |
| `users` | User projection and `identity.user.*` handlers; lazy upsert from token claims |
| `catalog` | Albums, artists, genres; `MetadataProvider` port with MusicBrainz and fixture adapters; rate limiter; search |
| `social` | Follows and follower/following lists |
| `ratings` | Ratings and album statistics |
| `reviews` / `diary` / `posts` | The three content types |
| `interactions` | Likes (per target type), comments, counters. Replies (US-034) are deferred |
| `profiles` | Public profile composition, favourites, counts |
| `feed` | Activity rows (written by subscribing to in‑process domain events), home and explore queries, enrichment |
| `moderation` | Hide/restore with a reason, moderation log |

Each app has `models.py`, `services.py` (write use cases: the transaction boundary, policy checks, domain events), `selectors.py` (read queries including visibility rules), `policies.py`, and `api/` (thin DRF views with separate input/output serializers). Views never use the ORM directly. Content apps never import `feed`; `feed` subscribes to their domain events.

*As implemented (2026-12-02):* not every app has every file. `policies.py` exists in `diary`, `interactions`, `posts`, `reviews` and `social`; `profiles` has only `selectors.py` and `api/` (no models); account erasure lives in per‑app `erasure.py` modules registered with `users.erasure`. A thirteenth app, `demo`, holds the demo‑content seed and the D‑1 generator. Layer rules are in `services/core/.importlinter`.

**Notification [D]:** `inbox` (aio‑pika consumer, handler registry by event type, idempotency) → `notifications` (recipient rules DR‑40…43, repository) and `snapshots` (user projection); `api` (FastAPI routers).

*As implemented (2026-12-02):* each module is a package with a single `__init__.py`. A `content` module holds the `content_states` markers used for moderation and deletion; `api.py`, `auth.py`, `db.py` and `bootstrap.py` are top‑level modules; *2026‑12‑04:* `channels` holds the `EmailSender` port and the Amazon SES SMTP adapter (stdlib `smtplib` in a worker thread, TLS verified); a new `emails` module holds contacts, follow email jobs and the sender task (`EmailDispatcher`), started in the lifespan only when `NOTIF_EMAIL_ENABLED=true`. Layers (`services/notification/.importlinter`): `inbox` → `emails` → `notifications` → `content` | `snapshots` → `channels`.

**`musicbox-common` [D]:** `auth`, `events`, `errors`, `pagination`, `logging`. It has thin Django and FastAPI adapters. **No models and no business rules**, which keeps the shared library from coupling the services.

---

## 4. Communication

### 4.1 Gateway routing

| Path prefix | Upstream |
|---|---|
| `/api/v1/auth/`, `/api/v1/account`, `/api/v1/admin/users` | identity |
| `/api/v1/notifications` | notification |
| `/api/v1/` (everything else) | core‑api |
| `/media/avatars/` | Identity's avatar volume (read‑only mount) |
| `/` | SPA (`index.html` fallback) |
| `/.well-known/jwks.json` | **not exposed** (internal network only) |

The gateway adds `X-Request-ID`, limits bodies (1 MB; 2 MB on the avatar route) and sets CSP and security headers. Services trust `X-Forwarded-For` only from the gateway.

*As implemented (2026-12-02, `gateway/nginx.conf`):* the gateway passes a client `X-Request-ID` through or generates one. Bodies are limited to 1 MB, and to 3 MB on `PUT /api/v1/account/avatar` to leave room for multipart overhead; Identity rejects an image over 2 MB with `413 file_too_large`. `nosniff`, `Referrer-Policy` and `X-Frame-Options` are set on every response; the CSP is set on SPA responses only. The gateway overwrites `X-Real-IP` and `X-Forwarded-For` with the connecting address. Identity reads the client IP for throttling from `X-Real-IP` without checking the sender; only the gateway publishes a host port, so the header can be forged only from inside the Compose networks. `/api/` paths that match no upstream return 404.

### 4.2 Events

Source: `diagrams/09-event-topology.mmd`. Payloads and envelope: `api-design.md` §6.

<!-- include: diagrams/09-event-topology.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — RabbitMQ topology (quorum queues, delivery limit 5, dead-lettering)
%% Revised 2026-12-02 (target scope): the identity.contact.email_set.v1 event and its binding were planned.
%% Revised 2026-12-04: implemented; only notif.identity-events binds identity.contact.#.
flowchart LR
    idp["Identity<br/>outbox relay"] -->|"identity.user.registered.v1<br/>identity.user.profile_updated.v1<br/>identity.user.status_changed.v1<br/>identity.user.deleted.v1"| ex
    corep["Core worker<br/>outbox relay"] -->|"core.follow.created.v1<br/>core.like.created.v1<br/>core.comment.created.v1<br/>core.content.removed.v1<br/>core.content.restored.v1"| ex

    ex{{"musicbox.events<br/>topic exchange"}}
    dlx{{"musicbox.dlx<br/>topic exchange"}}

    ex -->|"identity.user.#"| q1["core.identity-events<br/>(quorum)"]
    ex -->|"identity.user.#"| q2["notif.identity-events<br/>(quorum)"]
    idp -->|"identity.contact.email_set.v1<br/>(private: email address)"| ex
    ex -->|"identity.contact.# (Notification only)"| q2
    ex -->|"core.follow.#, core.like.#,<br/>core.comment.#, core.content.#"| q3["notif.core-events<br/>(quorum)"]

    q1 --> c1["Core consumer"]
    q2 --> c2["Notification consumer"]
    q3 --> c2

    q1 -.->|"after 5 deliveries"| dlx
    q2 -.->|"after 5 deliveries"| dlx
    q3 -.->|"after 5 deliveries"| dlx
    dlx --> d1["core.identity-events.dlq"]
    dlx --> d2["notif.identity-events.dlq"]
    dlx --> d3["notif.core-events.dlq"]
```
<!-- end include -->

| Producer → consumer | Events | Effect |
|---|---|---|
| Identity → Core, Notification | `identity.user.registered / profile_updated / status_changed / deleted` | Maintain projections; on `blocked`, content is hidden by the visibility joins and album stats are rebuilt; on `deleted`, batched cleanup (`database-design.md` §3.2) |
| Core → Notification | `core.follow.created`, `core.like.created`, `core.comment.created` | FOLLOW, LIKE, COMMENT notifications (DR‑40…43). REPLY is reserved for deferred replies and not produced |
| Core → Notification | `core.content.removed / restored` | Delete or hide notifications that reference the target (DR‑45) |

Reliability: a transactional outbox in each producer (relay with `SKIP LOCKED`, so parallel relays avoid claiming the same locked rows; crash/retry duplicates remain possible), publisher confirms, consumer‑declared quorum queues, `x-delivery-limit=5`, dead‑letter queues, and idempotent consumers keyed by `event_id`. Unfollow and unlike emit nothing, because de‑duplication means there's nothing to undo.

*Relays and consumers as implemented (2026-12-02):*

- Identity: an asyncio relay in the FastAPI lifespan of each uvicorn worker (two workers) polls every 0.5 s (`IDENTITY_OUTBOX_POLL_INTERVAL_SECONDS`) and publishes up to 100 rows per transaction.
- Core: `transaction.on_commit` enqueues the `platform.publish_outbox` Celery task through the Redis broker (db1). The embedded beat also runs it every 5 s (`CORE_OUTBOX_SWEEP_SECONDS`). *2026‑12‑09:* beat keeps its schedule in memory (`CELERY_BEAT_SCHEDULER = "celery.beat:Scheduler"`); the earlier `/tmp/celerybeat-schedule` file is gone (see §8 note below). One run publishes at most 10 batches of 100 rows; each batch selects, publishes and marks rows inside one MySQL transaction. While Redis is down neither path runs, so Core events wait in the outbox.
- Core consumer: the `inbox` row and the handler's writes are one MySQL transaction. A duplicate `event_id` fails the insert and the message is acknowledged without running the handler.
- Notification consumer: no transaction spans the steps. It looks up `processed_events`, runs the handler, then inserts the `processed_events` document, then acknowledges. A crash after the handler and before the insert leads to redelivery and a second handler run; duplicates are prevented by the handlers themselves (unique `dedupe_key` with `$setOnInsert`, versioned snapshot and content-state updates). Two concurrent deliveries of one event can both pass the lookup for the same reason.

### 4.3 Consistency targets (NFR‑081, NFR‑082 in `requirements.md`)

- Projection lag (Identity → Core/Notification): **p95 ≤ 2 s** locally.
- A notification is visible after its action: **p95 ≤ 2 s**.
- Deleted account: can't authenticate **immediately** (Redis). Content becomes invisible once the event is applied (≤ 2 s) and is physically removed within ≤ 60 s.

*Status (2026-12-02):* these are targets; none has been measured. The NFR‑082 wording "notification visible" can mean either the notification existing in MongoDB and being returned by the API, or the user seeing it in the SPA. The SPA polls the unread count every 60 s while the tab is visible (and refetches on return to the tab when the last fetch is older than 30 s), so the badge can show a new notification up to about 60 s after it exists on the server. The ≤ 2 s target can therefore only be met in the first sense. *Proposal for discussion (author, 2026-12-02), not a confirmed reading of NFR‑082 and not a result:* measure two delays separately, (a) action → notification available through the API and (b) action → notification shown in the SPA, and apply the 2 s target to (a). (b) is bounded by the 60 s polling. Neither has been measured (`documentation-reconciliation.md`).

---

## 5. Authentication and Authorization

Mechanism and reasons: ADR‑0005. Sequence (source `diagrams/06-seq-auth-jwt-refresh.mmd`):

<!-- include: diagrams/06-seq-auth-jwt-refresh.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — authentication, authenticated request, refresh rotation, reuse detection, logout
%% Revised 2026-12-02 to match the code: lazy JWKS fetch, throttle read before INCR, EXISTS on the deny key, logout order.
sequenceDiagram
    autonumber
    actor U as User
    participant S as SPA (browser)
    participant G as Gateway
    participant I as Identity
    participant P as PostgreSQL
    participant R as Redis
    participant C as Core API

    U->>S: enter identifier and password
    S->>G: POST /api/v1/auth/login
    G->>I: forward (X-Request-ID, X-Real-IP)
    I->>R: GET login throttle counter (identifier, IP), a Redis error disables the throttle
    I->>P: load account by username or email
    I->>I: verify Argon2id hash (failure: INCR counter, 401), blocked: 403
    I->>P: insert refresh token (new family, hash only)
    I-->>S: 200 access JWT (EdDSA, 15 min) + Set-Cookie musicbox_rt (HttpOnly, SameSite=Strict, Path=/api/v1/auth)
    Note over S: access token kept in memory only

    S->>G: GET /api/v1/feed (Bearer access JWT)
    G->>C: forward
    opt first token in this worker process, kid unknown, or keys older than 1 h
        C->>I: GET /.well-known/jwks.json (3 s timeout, at most once per 10 s after a successful fetch)
    end
    C->>C: verify signature, iss, aud, exp, typ = access
    C->>R: pipeline EXISTS auth:deny:jti:{jti}, HGETALL auth:user:{sub}
    alt token denied, issued before revoked_before, or status not active
        C-->>S: 401 token_invalid
    else Redis unavailable
        Note over C: GET/HEAD/OPTIONS continue without the check (fail open), other methods get 503
        C-->>S: 200 feed page (this GET), or 503 service_unavailable
    else valid
        C-->>S: 200 feed page
    end

    Note over S: later, access token expired
    S->>G: GET /api/v1/feed
    G->>C: forward
    C-->>S: 401 token_expired
    S->>G: POST /api/v1/auth/refresh (cookie + X-CSRF: 1), single-flight
    G->>I: forward
    I->>P: find token by hash (SELECT ... FOR UPDATE)
    alt token already rotated (reuse)
        I->>P: revoke the whole family
        I-->>S: 401 token_invalid, clear cookie
        S->>U: redirect to login, keep target URL
    else token valid and account active
        I->>P: insert successor (same family), revoke old token
        I-->>S: 200 new access JWT + rotated cookie
        S->>G: retry GET /api/v1/feed once
    end

    U->>S: log out
    S->>G: POST /api/v1/auth/logout (Bearer + cookie + X-CSRF)
    G->>I: forward
    I->>P: revoke refresh family, commit
    I->>R: SET auth:deny:jti:{jti} EX remaining lifetime (error is logged, not returned)
    I-->>S: 204, clear cookie
```
<!-- end include -->

**Request check in every service** (`musicbox-common.auth`): verify the EdDSA signature (cached JWKS), `aud`, `exp` and `typ=access` → one pipelined Redis round trip (`auth:deny:jti:{jti}`, `auth:user:{sub}`) → reject if the token is denied, issued before `revoked_before`, or the status isn't active → build `Principal(user_id, username, role, permissions)` → the endpoint's permission and resource **policy** (owner / content owner / visibility). Each permission‑matrix row maps to policy tests (NFR‑022).

**Security events (Identity writes Redis synchronously, then the outbox):**

| Event | Redis | Outbox |
|---|---|---|
| Logout | `auth:deny:jti:{jti}` (TTL = remaining) + revoke the refresh family. *As implemented:* the family is revoked and committed first; the deny‑list write follows and a Redis error is only logged, so the access token then stays valid until it expires | — |
| Password change | ~~`revoked_before = now` +~~ revoke the other families. *As implemented:* nothing is written to Redis; PostgreSQL revokes every refresh family except the current session's. Other sessions keep working with their access tokens until those expire (≤ 15 min) and fail at their next refresh. NFR‑032 does not list password change. *Proposed, not decided or implemented (author's direction, 2026-12-02):* revoke the other sessions' access tokens immediately as a security improvement | — |
| Block / unblock | status + `revoked_before` / clear | `identity.user.status_changed.v1` |
| Role change | `revoked_before = now` (the next refresh picks up the new role). *Deferred (B‑26):* no endpoint changes roles | — |
| Delete account | status deleted + revoke all. *As implemented:* tombstone, refresh revocation, outbox anonymization and the outbox row are flushed; Redis is set to `deleted` before the commit (Redis error → `503`, nothing changes); a failed commit restores the previous Redis state; the avatar file is removed after the commit | `identity.user.deleted.v1` |

**Registration race [D]:** if a new user calls Core before `identity.user.registered` arrives, Core upserts a minimal projection from the token claims (`sub`, `username`). The event later completes it (version‑checked).

**If Redis is down [D]:** fail closed for writes and admin endpoints, fail open for public reads. This is documented as a trade‑off (R5).

*As implemented (2026-12-02):* the design sentence above does not match the code. Fail‑open is decided by HTTP method, not by whether an endpoint is public or administrative:

| Service | Behaviour with Redis db0 unreachable | Code |
|---|---|---|
| Core | Bearer requests with `GET`, `HEAD` or `OPTIONS` skip the deny‑list and status check and continue; every other method gets `503 service_unavailable`. Guest requests carry no token and are unaffected | `apps/platform/authentication.py` (`SAFE_METHODS`) |
| Notification | `GET` and `HEAD` continue unchecked; `POST …/read` and `…/read-all` get `503` | `notifier/auth.py` |
| Identity | Every bearer‑checked endpoint gets `503`, including `GET /account` and the admin lists. Login, registration and refresh work, because they need no auth state; the login and registration throttles are skipped (logged). Logout returns `204` and revokes the refresh family but cannot write the deny‑list entry | `identity/web.py`, `sessions/store.py`, `sessions/handlers.py` |

Consequence: during an outage a signature‑valid, unexpired access token of a logged‑out, blocked or deleted user still reads in Core and Notification, including the owner's private diary, the home feed, the inbox and Core's admin `GET /admin/moderation/log` (the role comes from the token). The window is bounded by the 15‑minute token lifetime. Readiness probes report `503` meanwhile.

*Proposed, not decided or implemented (author's direction, 2026-12-02):* fail closed (`503`) for every request that needs a valid session, including authenticated and admin reads, and keep public reads without authentication available. The code has not been changed. Library tests cover the reader's fail‑open/closed switch (`packages/musicbox-common/tests/test_auth_state.py`); no service test exercises the per‑method choice.

---

## 6. MusicBrainz Integration, Caching and Offline Mode

Mechanism: ADR‑0006.

| Scenario | Behaviour | Requirement |
|---|---|---|
| Search (live) | Local FULLTEXT → Redis search cache (24 h) → on a miss: limiter slot (≤ 3 s wait) → MB release‑group search (Album/EP) → merge by MBID | US‑016, NFR‑062 |
| Search (offline, or MB down) | Local only; `external_status = offline \| unavailable` | DR‑24 |
| Open an unstored MBID | Lookup with `inc=artist-credits+genres` → type check → one transaction (artists, genres, album, stats row) | US‑013 |
| Stale record (> 30 days) | Served immediately; deduplicated Celery refresh using the same limiter; no scheduled bulk jobs | FR‑020, EXT‑005 |
| Artist discography (Should) | Browse release groups (`type=album|ep`, `limit=100`) → stubs. *Not implemented. 2026‑12‑02:* the minimal target artist page uses stored albums only and makes no outbound call; this browse is open question AQ‑1 (§12) | US‑015 |
| Tests | respx fixtures + network guard | NFR‑027 |

User‑Agent: `Musicbox/<version> ( <MB_USER_AGENT_CONTACT> )`. Live mode refuses to start without a contact (NFR‑061). Default `CATALOG_MODE=offline`.

---

## 7. Unified Feed and Notifications

Implemented through M5. Account erasure uses permanent minimal Core deletion markers and Notification content/user tombstones; replay and historical feed backfill have explicit limitations (ADR-0010). Performance targets remain unmeasured on D-1; synthetic query checks and functional smoke do not establish p95 latency.

### 7.1 Feed write rules (DR‑31, implemented in Core services; `feed` reacts to in‑process domain events)

| Action | Activity effect |
|---|---|
| First standalone rating (no review exists) | insert `RATING` |
| Rating changed | none (the value is read at render time) |
| Rating removed | delete `RATING` |
| Review created (± rating) | insert `REVIEW`; delete the user's `RATING` activity for that album |
| Diary entry created (± rating) | insert `DIARY` if public; no `RATING` |
| Diary visibility changed | toggle `is_visible`, keep `created_at` |
| Post created | insert `POST` |
| Source deleted | activity removed by FK cascade |
| Hide / restore | toggle `is_visible` |

Read side: `GET /api/v1/feed`, `/api/v1/feed/explore`. The items are fully enriched (FR‑044), so one request renders a page. Query and indexes: ADR‑0007, `database-design.md` §3.4.

*As implemented (2026-12-02, `apps/feed/selectors.py`):* the home feed takes the viewer's followees plus the viewer, keeps actors whose projection is `active`, and for each of them reads the latest visible activities through `JOIN LATERAL (… ORDER BY created_at DESC, id DESC LIMIT n+1)` on `activity_actor_recent_idx`; the outer query sorts those rows and keeps `n+1`. Explore uses `STRAIGHT_JOIN` over `activity_recent_idx` (or `activity_verb_recent_idx` with `type`). The page is then loaded with one joined query (actor, album and source row), plus one `liked_by_me` query per likeable type and one query for the current ratings of reviewed albums.

### 7.2 Main user flow: search album → rate/review → feed → notification

Source: `diagrams/07-seq-main-user-flow.mmd`.

<!-- include: diagrams/07-seq-main-user-flow.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — main flow: search album -> rate/review -> follower's feed -> notification
%% Revised 2026-12-02 to match the code: LATERAL feed query, select_related enrichment, relay via the Celery broker (Redis db1), processed_events written after the handler, polling lag.
sequenceDiagram
    autonumber
    actor A as Ann (author)
    actor B as Ben (follows Ann)
    participant G as Gateway
    participant C as Core API
    participant DB as MySQL
    participant R as Redis
    participant MB as MusicBrainz
    participant W as Core worker
    participant Q as RabbitMQ
    participant N as Notification
    participant M as MongoDB

    A->>G: GET /api/v1/albums?q=ok computer
    G->>C: forward
    C->>DB: local FULLTEXT search
    C->>R: GET mbsearch:{hash}
    alt cache miss and CATALOG_MODE = live
        C->>R: SET mb:slot NX PX 1000 (wait up to 3 s)
        C->>MB: GET /ws/2/release-group?query=... (User-Agent)
        C->>R: SET mbsearch:{hash} EX 86400
    end
    C-->>A: 200 merged results, external_status

    A->>G: GET /api/v1/albums/mbid/{mbid}
    G->>C: forward
    alt album not stored
        C->>MB: GET release-group/{mbid}?inc=artist-credits+genres (rate-limited)
        C->>DB: one transaction: upsert artists, genres, album, stats row
    end
    C-->>A: 200 album page data

    A->>G: POST /api/v1/albums/{id}/reviews {body, rating 4.5}
    G->>C: forward
    C->>DB: one transaction: upsert rating, update stats, insert review, insert REVIEW activity, delete RATING activity
    C-->>A: 201 review

    B->>G: GET /api/v1/feed
    G->>C: forward
    C->>DB: followees + self JOIN active user_profile JOIN LATERAL (latest visible activity per actor), keyset, LIMIT 21
    C->>DB: load the 20 activities with actor, album and source (one joined query), then liked_by_me and current review ratings
    C-->>B: 200 items (Ann's REVIEW first)

    B->>G: PUT /api/v1/reviews/{id}/like
    G->>C: forward
    C->>DB: one transaction: insert review_like, like_count + 1, insert outbox core.like.created.v1
    C-->>B: 204
    C->>R: on_commit: enqueue publish_outbox (Celery broker, db1)
    R->>W: deliver the task
    Note over W: also a beat sweep every 5 s if the enqueue was lost
    W->>DB: one transaction: SELECT unpublished outbox FOR UPDATE SKIP LOCKED LIMIT 100
    W->>Q: publish to musicbox.events (publisher confirm, mandatory)
    W->>DB: mark published, commit
    Q->>N: deliver from notif.core-events
    N->>M: find processed_event (found: ack and stop)
    N->>N: recipient = review author (Ann), not self
    N->>M: upsert notification by dedupe_key ($setOnInsert)
    N->>M: insert processed_event (after the handler, not atomic with it)
    N-->>Q: ack
    Note over N,M: the notification now exists on the server (NFR-082 target: p95 ≤ 2 s, unmeasured)

    loop every 60 s while the tab is visible (and on return if the last fetch is older than 30 s)
        A->>G: GET /api/v1/notifications/unread-count
        G->>N: forward
        N-->>A: 200 {count: 1}
    end
    Note over A: the badge can lag the server by up to one polling interval
    A->>G: GET /api/v1/notifications
    G->>N: forward
    N-->>A: 200 LIKE by Ben on your review
```
<!-- end include -->

If the Notification Service or RabbitMQ is down, steps up to the like still succeed. The event waits in the outbox or queue and the notification appears when the service is back (evaluation scenario, B‑52).

The diagram separates two moments: the notification exists on the server once the consumer has stored it, and the author sees the badge change only at the next unread‑count poll (every 60 s while the tab is visible). An open inbox page shows it when that page fetches again. The UI delay has not been measured.

---

## 8. Local Docker Deployment

Source: `diagrams/08-docker-deployment.mmd`. Mechanism: ADR‑0008.

<!-- include: diagrams/08-docker-deployment.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — local Docker Compose deployment (default profile = prod targets)
%% Revised 2026-12-01 to match compose.yaml: split migrate/seed jobs, rabbitmq 4.1, identity-avatars volume, RabbitMQ UI only via compose.dev.yaml. Mailpit stays a planned (Could) container and is not in compose.yaml.
%% Revised 2026-12-02 (target scope): Mailpit is planned for the new-follower email (target version); still not in compose.yaml.
%% Revised 2026-12-03 (target scope): Mailpit and port 8025 removed from the plan; the planned email goes from notification over the edge network to Amazon SES SMTP (external, optional). No new container or published port.
%% Revised 2026-12-04: implemented as an asyncio task in the notification process; disabled by default.
%% Revised 2026-12-02: process models from the Dockerfiles and compose.yaml (uvicorn workers, celery concurrency), core-consumer uses Redis db1 to enqueue erasure tasks.
flowchart TB
    ses[("Amazon SES SMTP<br/>email-smtp.REGION.amazonaws.com<br/>(external, optional, off by default)")]
    subgraph host["Developer machine — Docker Engine / Desktop"]
        port8080(["localhost:8080"])
        port15672(["localhost:15672<br/>(compose.dev.yaml only)"])

        subgraph edge["network: edge"]
            gateway["gateway<br/>nginx + built SPA"]
        end

        subgraph apps["network: edge + backend"]
            identity["identity<br/>uvicorn, 2 workers<br/>(outbox relay in each)"]
            coreapi["core-api<br/>gunicorn, 3 workers (Django WSGI)"]
            notification["notification<br/>uvicorn, 1 process + consumer"]
            coreworker["core-worker<br/>celery worker --beat, concurrency 2"]
        end

        subgraph backend["network: backend (internal: true)"]
            coreconsumer["core-consumer<br/>manage.py consume_events"]
            postgres[("postgres:17")]
            mysql[("mysql:8.4")]
            mongo[("mongo:8.0")]
            redis[("redis:7.4")]
            rabbitmq{{"rabbitmq:4.1-management"}}
        end

        subgraph jobs["one-off jobs"]
            migrate["migrate-identity + migrate-core<br/>alembic upgrade / django migrate"]
            seed["seed + seed-catalog<br/>bootstrap admin, offline catalog fixtures<br/>seed-demo + seed-demo-content (profile demo, B-40)"]
        end

        subgraph vols["named volumes"]
            v_pg[/"pg-data"/]
            v_my[/"mysql-data"/]
            v_mg[/"mongo-data"/]
            v_rd[/"redis-data"/]
            v_mq[/"rabbit-data"/]
            v_keys[/"identity-keys"/]
            v_av[/"identity-avatars"/]
        end
    end

    port8080 --> gateway
    port15672 -.-> rabbitmq
    gateway --> identity
    gateway --> coreapi
    gateway --> notification
    gateway -->|"read-only /media/avatars"| v_av

    identity --> postgres
    identity --> redis
    identity --> rabbitmq
    identity --> v_keys
    identity --> v_av
    coreapi --> mysql
    coreapi --> redis
    coreworker --> mysql
    coreworker --> redis
    coreworker --> rabbitmq
    coreconsumer --> mysql
    coreconsumer --> rabbitmq
    coreconsumer --> redis
    notification --> mongo
    notification --> redis
    notification --> rabbitmq
    notification -.->|"SMTP + TLS 587,<br/>only when NOTIF_EMAIL_ENABLED"| ses

    postgres --- v_pg
    mysql --- v_my
    mongo --- v_mg
    redis --- v_rd
    rabbitmq --- v_mq

    migrate -->|"before apps start"| postgres
    migrate --> mysql
    seed -->|"after migrate"| identity
    seed --> mysql
```
<!-- end include -->

| Container | Image / process | Host port | Starts after (healthy / completed) | Health check |
|---|---|---|---|---|
| `gateway` | Nginx + SPA build (multi‑stage) | **8080** | identity, core‑api, notification (*as implemented:* notification only `service_started`) | `GET /healthz` |
| `identity` | FastAPI on gunicorn + uvicorn workers; the outbox relay runs as a lifespan task. *As implemented:* `uvicorn --workers 2`, one relay per worker | — | postgres, redis, rabbitmq, migrate | `/health/ready` |
| `core-api` | Django on gunicorn (3 workers) | — | mysql, redis, rabbitmq, identity, migrate. *As implemented:* mysql, redis, `migrate-core`, `seed-catalog`, identity (no rabbitmq) | `/health/ready` |
| `core-worker` | Celery worker with embedded beat (`--beat`, in‑memory schedule, no schedule file; the only beat in the stack), concurrency 2 | — | as core‑api. *As implemented:* mysql, redis, rabbitmq, `migrate-core` | `celery inspect ping` |
| `core-consumer` | `manage.py consume_events` (identity events) | — | as core‑api. *As implemented:* mysql, rabbitmq, `migrate-core` | heartbeat file |
| `notification` | FastAPI + aio‑pika consumer (lifespan), one uvicorn process | — | mongo, redis, rabbitmq, identity | `/health/ready` |
| `postgres` / `mysql` / `mongo` / `redis` / `rabbitmq` | official images (17 / 8.4 / 8.0 / 7.4 / 4‑management) | none (dev override maps 5433/3307/27018/6380/15672) | — | native ping |
| `migrate`, `seed` | one‑off jobs (service images) | — | databases → migrate → seed | exit code 0 |
| ~~`mailpit`~~ | ~~*planned, not in `compose.yaml`.* Could; 2026‑12‑02: target scope (local SMTP catcher for the new‑follower email, §12)*~~ *Superseded 2026‑12‑03: no Mailpit container; the planned email uses Amazon SES, an external service (§12)* | ~~8025 (UI; SMTP 1025 internal)~~ none | — | — |

*Implementation note (2026-12-01):* `compose.yaml` splits the one‑off jobs into `migrate-identity`, `migrate-core`, `seed` (bootstrap admin) and `seed-catalog` (offline fixtures); *update 2026-12-02:* demo users and content come from `seed-demo` and `seed-demo-content` (Compose profile `demo`, run by `make seed`). RabbitMQ is `4.1-management`; its UI port 15672 and the datastore ports are published only by `compose.dev.yaml`. Three `*-tests` services run under the `test` profile. No `mailpit` or `k6` service exists yet.

**Totals (design):** 11 long‑running containers + 2 one‑off jobs (+ Mailpit optionally). As implemented: 11 long‑running containers + 4 one‑off jobs, no Mailpit. *Target (2026‑12‑03):* still 11 long‑running containers and only the gateway port; the planned new‑follower email reaches Amazon SES over the internet from `notification` (on `edge`) only when `NOTIF_EMAIL_ENABLED=true`, so NFR‑007 needs no exception. Networks: `edge` (gateway + APIs + `core-worker`, which needs outbound access for live catalog refreshes) and `backend` (`internal: true`, every container except the gateway). RAM ≈ 2–3 GB **[A]**, to be measured in P4‑02.

Commands: `cp .env.example .env && docker compose up --build` (prod targets, offline catalog, demo data). *Correction (2026-12-02):* `up` seeds the admin and the catalog fixtures; the demo users and content need `make seed` (Compose profile `demo`). Dev: `docker compose -f compose.yaml -f compose.dev.yaml up` (bind mounts, autoreload, datastore ports exposed). *Correction (2026-12-01):* the dev override has no Vite service behind the gateway; the SPA dev server runs on the host with `MUSICBOX_GATEWAY_URL=http://localhost:8080 npm run dev`, which proxies `/api` and `/media` to the gateway.

*Beat fix (2026‑12‑09):* until then `core-worker` ran `--beat --schedule=/tmp/celerybeat-schedule` with Celery's default `PersistentScheduler`, which stores its last‑run times through `shelve`; on Python 3.13 that is SQLite (`dbm.sqlite3`). On fresh stacks and after `docker compose restart core-worker`, the beat child process sometimes died at its first schedule write with `sqlite3.OperationalError: locking protocol`. The worker process and its `celery inspect ping` health check stayed healthy, so the 5 s outbox sweep and the erasure sweep silently stopped; replayed outbox rows (ADR‑0010) then stayed unpublished. Both schedules are fixed intervals from settings, so nothing needs to survive a restart: beat now uses the in‑memory `celery.beat.Scheduler` and writes no file. One beat runs in the stack (only `core-worker` starts it, one replica). Regression check: `tests/unit/test_beat_schedule.py` (scheduler class, no file written, both schedule entries); runtime check in `evaluation/target-scope-2026-12-04.md` §5.

---

## 9. Cross‑cutting Concerns

| Concern | Design |
|---|---|
| Errors | RFC 9457 from `musicbox-common.errors`; one code catalogue (`api-design.md` §3) |
| Logging and tracing | JSON logs to stdout; `request_id` from the gateway; `correlation_id` in the event envelope, so one user action can be traced across services |
| Validation | DRF serializers (Core) and Pydantic (`extra="forbid"`) reject unknown fields (NFR‑034) |
| Time | UTC everywhere; `Clock` port for tests |
| Configuration | One typed settings object per service, loaded at start‑up (not at import); fail fast; root `.env` with prefixes `IDENTITY_`, `CORE_`, `NOTIF_` |
| OpenAPI | Generated per service; committed to `contracts/openapi/`; SPA clients generated from it |

---

## 10. Technical Risks and Unnecessary Complexity

### 10.1 Risks

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | **Schedule overrun.** Estimated ≈ 89–117 days vs ≈ 85–95 days capacity (`implementation-plan.md` §7) | **High / High** | Deferred items fixed up front; vertical slice first; end‑of‑M1 checkpoint with the monolith fallback (ADR‑0001 §6); confirm capacity A‑01 now |
| R2 | Eventual‑consistency bugs (missing projection, out‑of‑order or duplicate events) | Medium / Medium | Lazy upsert, version checks, inbox, contract tests, B‑52 scenarios |
| R3 | Feed performance on MySQL for large follow sets | Medium / Medium | Activity table + indexes; EXPLAIN on D‑1; fan‑out experiment as fallback |
| R4 | MusicBrainz throttling while recording fixtures or in demos | Medium / Low | Global limiter; offline default; fixtures recorded once |
| R5 | Shared Redis as a single point of failure for auth | Low / High (locally) | Health checks; fail‑closed writes; documented trade‑off |
| R6 | Two frameworks double the tooling | Medium / Low | Shared library; identical Ruff/mypy config; one Make interface |
| R7 | Laptop resources (11 containers + Playwright + k6) | Medium / Medium | Measure in P4‑02; memory limits; stop the SPA during load tests |
| R8 | Supervisor rejects the domain/notification changes | Low / Medium | Send `diploma-alignment.md` early; email channel available as a Could. *2026‑12‑02:* the new‑follower email is now in the target scope (planned). *2026‑12‑03:* through Amazon SES SMTP, which matches the SES named in the thesis description |
| R9 | Library churn (React 19, Router 7, Storybook majors) | Low / Low | Pin at P4‑01; upgrade only between milestones |

### 10.2 Complexity review

**Essential complexity**, needed for the requirements or the thesis title: three services with their own data; events with an outbox; JWT with refresh and revocation; the MusicBrainz limiter and cache; the activity feed.

**Accidental complexity avoided:** see `tech-stack.md` §5 (no Kubernetes, Kafka, event sourcing, extra microservices, Elasticsearch, WebSockets, external IdP, mandatory AWS).

**Complexity kept but removable if R1 materialises**, in the order to drop it:

| Item | Saving | Consequence of dropping it |
|---|---|---|
| Separate `core-consumer` container → run the consumer inside `core-worker` with a process manager | ≈ 0.5 d | One more process per container |
| Circuit breaker in the MusicBrainz adapter (Should, NFR‑064) | ≈ 0.5 d | Retries only |
| Refresh‑token reuse detection (Should) | ≈ 0.5 d | Rotation without family revocation |
| EdDSA + JWKS → a shared HS256 secret (as in the original description) | ≈ 1 d | Any service could mint tokens. Weaker, but matches the thesis text |
| MongoDB → a separate database on the Identity PostgreSQL server | ≈ 1 d + one container fewer | Deviates from the described stack (inform the supervisor) |
| Email channel (Could) *(2026‑12‑02: no longer removable; new‑follower email is target scope, §12)* | ≈ 1 d | In‑app only |

---

## 11. Confirmed Facts vs Assumptions

**Confirmed [C]:** the thesis title and named stack (`Praca dyplomowa.docx`); requirements, roles and backlog (Phase 2); version facts checked 2026‑10‑18 (`tech-stack.md`); MusicBrainz policies (`requirements.md` §9.1).

**Proposed decisions [D]:** everything in §1, the ADRs, and the companion documents.

**Assumptions [A]:** capacity ≈ 85–95 days (A‑01, **unconfirmed — the most important open input**); the faculty accepts a description update without a title change, and allows a title change if the fallback is needed; the laptop runs 11 containers in ≈ 2–3 GB; the new repository location (`implementation-plan.md` §2); Cover Art Archive hot‑linking is acceptable for a local demo (A‑05).

---

## 12. Target‑Scope Additions (implemented 2026‑12‑04)

*Added 2026-12-02 after the author's decision to make three features mandatory for the target version; implemented 2026‑12‑04.* The new‑follower email is disabled by default and has been tested only with a fake sender and a local SMTP stub; the real SES sandbox demonstration has not been run. Live discography browse (AQ‑1) is not implemented. *History:* when this section was written, nothing in it existed in the code at `31440ae`; the diagrams above show the implemented system, with ~~Mailpit~~ the planned elements marked as planned (*2026‑12‑03:* Amazon SES as an external system instead of Mailpit). Full design, acceptance criteria and open questions: `planned-features.md`.

| Feature | Services touched | Architectural effect |
|---|---|---|
| Email on new follower (US‑048) | common, Identity, Notification, Compose (environment pass‑through only) | New private event `identity.contact.email_set.v1` (prefix bound only by Notification, so Core never receives an address); Notification gets `email_contacts`, `email_jobs` and a sender task in its lifespan with an `EmailSender` port and SMTP adapter; ~~`mailpit` container for the demo, external SMTP by settings~~ *2026‑12‑03:* SMTP over TLS to Amazon SES (external, optional, off by default; demo in the SES sandbox to one allowed address; other recipients skipped, not redirected); no new container or port; credentials only in the local `.env`. Communication stays event‑only (ADR‑0004). Delivery is at least once per job, not exactly once; SES accepting a message is not proof of delivery to the mailbox |
| User search (US‑012) | Core, frontend | `GET /api/v1/users?q=` on the Core projection; no call to Identity; same visibility as profiles |
| Artist page (US‑015, minimal) | Core, frontend | `GET /api/v1/artists/{id}` from stored catalog data; no outbound request in either catalog mode; live discography browse is a separate open question (AQ‑1) |

| Top‑rated ranking (*2026‑12‑04*) | Core, frontend | `GET /api/v1/discover/albums?sort=top_rated` on `album_rating_stats`; Discover gets Popular / Top rated choices |

Gateway routing needs no change: `/api/v1/users` and `/api/v1/artists` fall under the Core prefix. The email sender task runs in the existing Notification process; `/health/ready` does not depend on SES.

