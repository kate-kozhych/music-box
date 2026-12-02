# Musicbox 2.0 — Architecture

| Item | Value |
|---|---|
| Version / status | 0.3 — Phase 3 rationale with backend M1–M5 implemented. See `backend-handoff.md` for current scope, evidence and limits. *2026-12-01:* frontend B‑32…B‑37 on `main` (B‑33…B‑37 merged as `948c298`), B‑38 on an unmerged branch; B‑39 and evaluation remain (`backlog.md` §2) |
| Date | 2026‑10‑18 |
| Inputs | `Praca dyplomowa.docx` (submitted topic), `LEGACY.md`, `requirements.md`, `permission-matrix.md`, `backlog.md` |
| Document map | **This file:** architecture, diagrams, responsibilities, communication · `tech-stack.md`: technologies and reasons · `database-design.md`: entities, constraints, ER diagrams · `api-design.md`: REST endpoints and event contracts · `implementation-plan.md`: repository structure, interfaces, order, legacy reuse, risks · `adr/`: decision records · `diagrams/`: editable Mermaid sources · `diploma-alignment.md`: thesis commitments |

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
| Legacy code | No copying; implementation style deliberately different from the legacy code | `implementation-plan.md` §6, ADR‑0009 |

---

## 2. System Architecture — C4 Container Diagram

Source: `diagrams/01-c4-container.mmd`.

<!-- include: diagrams/01-c4-container.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — C4 level 2 (container) diagram
%% Source of truth for docs/architecture.md §2. Edit here, then copy into the docs.
flowchart TB
    guest(["Guest / User / Admin<br/>[Person, web browser]"])
    mb[("MusicBrainz API<br/>[External system]<br/>music metadata, 1 req/s")]
    caa[("Cover Art Archive<br/>[External system]<br/>album artwork URLs")]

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
    capi -->|"reads auth:*, cache, limiter"| redis
    nt -->|"reads auth:*"| redis
    cwk -->|"broker, limiter"| redis

    id -->|"publishes identity.user.*"| mq
    cwk -->|"publishes core.*"| mq
    mq -->|"identity.user.*"| ccon
    mq -->|"identity.user.*, core.*"| nt

    capi -.->|"JWKS, cached"| id
    nt -.->|"JWKS, cached"| id

    capi -->|"search / lookup, rate-limited"| mb
    cwk -->|"lazy refresh, rate-limited"| mb
    guest -->|"loads images"| caa
```
<!-- end include -->

Notes:

- **[D]** The browser loads cover art directly from the Cover Art Archive (stored URLs, DR‑26). In offline mode the SPA renders generated placeholders.
- **[D]** JWKS is the only synchronous call between services. It's fetched on start‑up and on an unknown `kid`, then cached for 1 h. It isn't on the request path.

---

## 3. Services and Modules

Source: `diagrams/02-backend-modules.mmd`. Solid arrows are allowed imports, enforced by import‑linter (NFR‑029). Dashed arrows are events.

<!-- include: diagrams/02-backend-modules.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — backend services and internal modules
%% Solid arrows = allowed compile-time dependency (import). Dashed arrows = asynchronous events.
flowchart LR
    subgraph common["packages/musicbox-common (library, no business rules)"]
        c_auth["auth<br/>JWKS client, token verify,<br/>Redis auth-state check, permissions"]
        c_events["events<br/>envelope, payload models"]
        c_err["errors<br/>RFC 9457 problem details"]
        c_page["pagination<br/>cursor codec"]
        c_log["logging<br/>JSON, request ID"]
    end

    subgraph identity["Identity Service — vertical slices"]
        i_kernel["kernel<br/>unit of work, clock, ids, outbox"]
        i_acc["accounts<br/>register, profile, password, delete"]
        i_ses["sessions<br/>login, refresh families, logout, JWKS"]
        i_av["avatars<br/>storage port: local / S3"]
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
        k_users["users<br/>user projection"]
        k_cat["catalog<br/>albums, artists, genres,<br/>MetadataProvider port"]
        k_soc["social<br/>follows"]
        k_rat["ratings<br/>ratings, album stats"]
        k_rev["reviews"]
        k_dia["diary"]
        k_post["posts"]
        k_int["interactions<br/>likes, comments"]
        k_prof["profiles<br/>public profile, favourites"]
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
        n_api["api<br/>list, unread count, mark read"]
        n_inbox --> n_rules
        n_inbox --> n_snap
        n_api --> n_rules
        n_api --> n_snap
    end

    identity --> common
    core --> common
    notif --> common

    i_kernel -.->|"identity.user.*"| k_users
    i_kernel -.->|"identity.user.*"| n_snap
    k_plat -.->|"core.follow / like / comment / content"| n_inbox
```
<!-- end include -->

### 3.1 Responsibilities

| Service | Owns (source of truth) | Doesn't own | Main stories |
|---|---|---|---|
| **Identity** | Accounts (username, email, password hash, role, status), profile master data (display name, bio, avatar), refresh‑token families, signing keys, login throttling, user‑moderation log | Anything music or social | US‑001…003, US‑005, US‑006, US‑008, US‑009, US‑039, US‑040 |
| **Musicbox Core** | Catalog, ratings, reviews, diary, posts, comments, likes, follows, favourites, activity/feed, content moderation, **user projection** | Credentials, tokens, notifications | US‑004, US‑007, US‑010…035, US‑038 |
| **Notification** | Notifications and their read state, user snapshots, optional email delivery | Content, users | US‑036, US‑037 |
| **Gateway** | Routing, SPA hosting, `/media` files, request ID, body limits, security headers | Business logic | US‑041, NFR‑037, NFR‑072 |

The public profile (`GET /api/v1/users/{username}`) is served entirely by Core, from its projection plus its own counts. The most visited page therefore needs no cross‑service call. **[D]**

### 3.2 Module responsibilities per service

**Identity — vertical slices, each with its own domain / application / adapter layers [D]** (Clean Architecture **[C]** commitment; slice layout chosen to differ from the legacy layer‑by‑type layout, `implementation-plan.md` §6):

| Slice | Responsibility | Key ports (Protocols) |
|---|---|---|
| `kernel` | Unit of work, clock, ID generator, outbox writer, error types | `UnitOfWork`, `Clock`, `IdGenerator`, `Outbox` |
| `accounts` | Registration, profile update, password change, account deletion | `AccountRepository`, `PasswordHasher` |
| `sessions` | Login, refresh families, logout, token issuing, JWKS, auth‑state writes | `TokenSigner`, `RefreshTokenStore`, `AuthStateWriter`, `LoginThrottle` |
| `avatars` | Avatar upload/removal | `AvatarStorage` (local volume / S3) |
| `administration` | User list, block/unblock, admin bootstrap, moderation log. Role change is deferred (backlog B-26); the audit-log schema reserves a `role_change` action | uses `accounts` + `sessions` application services |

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

**Notification [D]:** `inbox` (aio‑pika consumer, handler registry by event type, idempotency) → `notifications` (recipient rules DR‑40…43, repository) and `snapshots` (user projection); `api` (FastAPI routers).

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

### 4.2 Events

Source: `diagrams/09-event-topology.mmd`. Payloads and envelope: `api-design.md` §6.

<!-- include: diagrams/09-event-topology.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — RabbitMQ topology (quorum queues, delivery limit 5, dead-lettering)
flowchart LR
    idp["Identity<br/>outbox relay"] -->|"identity.user.registered.v1<br/>identity.user.profile_updated.v1<br/>identity.user.status_changed.v1<br/>identity.user.deleted.v1"| ex
    corep["Core worker<br/>outbox relay"] -->|"core.follow.created.v1<br/>core.like.created.v1<br/>core.comment.created.v1<br/>core.content.removed.v1<br/>core.content.restored.v1"| ex

    ex{{"musicbox.events<br/>topic exchange"}}
    dlx{{"musicbox.dlx<br/>topic exchange"}}

    ex -->|"identity.user.#"| q1["core.identity-events<br/>(quorum)"]
    ex -->|"identity.user.#"| q2["notif.identity-events<br/>(quorum)"]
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

### 4.3 Consistency targets (NFR‑081, NFR‑082 in `requirements.md`)

- Projection lag (Identity → Core/Notification): **p95 ≤ 2 s** locally.
- A notification is visible after its action: **p95 ≤ 2 s**.
- Deleted account: can't authenticate **immediately** (Redis). Content becomes invisible once the event is applied (≤ 2 s) and is physically removed within ≤ 60 s.

---

## 5. Authentication and Authorization

Mechanism and reasons: ADR‑0005. Sequence (source `diagrams/06-seq-auth-jwt-refresh.mmd`):

<!-- include: diagrams/06-seq-auth-jwt-refresh.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — authentication, authenticated request, refresh rotation, reuse detection, logout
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
    G->>I: forward (X-Request-ID)
    I->>R: INCR login throttle (identifier, IP)
    I->>P: load account by username or email
    I->>I: verify Argon2id hash, status = active
    I->>P: insert refresh token (new family, hash only)
    I-->>S: 200 access JWT (EdDSA, 15 min) + Set-Cookie musicbox_rt (HttpOnly, SameSite=Strict, Path=/api/v1/auth)
    Note over S: access token kept in memory only

    S->>G: GET /api/v1/feed (Bearer access JWT)
    G->>C: forward
    C->>C: verify signature with cached JWKS, aud, exp, typ = access
    C->>R: pipeline GET auth:deny:jti:{jti}, HGETALL auth:user:{sub}
    alt token denied, issued before revoked_before, or status not active
        C-->>S: 401 token_invalid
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
    else token valid
        I->>P: revoke old token, insert successor (same family)
        I-->>S: 200 new access JWT + rotated cookie
        S->>G: retry GET /api/v1/feed once
    end

    U->>S: log out
    S->>G: POST /api/v1/auth/logout (Bearer + cookie + X-CSRF)
    G->>I: forward
    I->>R: SET auth:deny:jti:{jti} EX remaining lifetime
    I->>P: revoke refresh family
    I-->>S: 204, clear cookie
```
<!-- end include -->

**Request check in every service** (`musicbox-common.auth`): verify the EdDSA signature (cached JWKS), `aud`, `exp` and `typ=access` → one pipelined Redis round trip (`auth:deny:jti:{jti}`, `auth:user:{sub}`) → reject if the token is denied, issued before `revoked_before`, or the status isn't active → build `Principal(user_id, username, role, permissions)` → the endpoint's permission and resource **policy** (owner / content owner / visibility). Each permission‑matrix row maps to policy tests (NFR‑022).

**Security events (Identity writes Redis synchronously, then the outbox):**

| Event | Redis | Outbox |
|---|---|---|
| Logout | `auth:deny:jti:{jti}` (TTL = remaining) + revoke the refresh family | — |
| Password change | `revoked_before = now` + revoke the other families | — |
| Block / unblock | status + `revoked_before` / clear | `identity.user.status_changed.v1` |
| Role change | `revoked_before = now` (the next refresh picks up the new role) | — |
| Delete account | status deleted + revoke all | `identity.user.deleted.v1` |

**Registration race [D]:** if a new user calls Core before `identity.user.registered` arrives, Core upserts a minimal projection from the token claims (`sub`, `username`). The event later completes it (version‑checked).

**If Redis is down [D]:** fail closed for writes and admin endpoints, fail open for public reads. This is documented as a trade‑off (R5).

---

## 6. MusicBrainz Integration, Caching and Offline Mode

Mechanism: ADR‑0006.

| Scenario | Behaviour | Requirement |
|---|---|---|
| Search (live) | Local FULLTEXT → Redis search cache (24 h) → on a miss: limiter slot (≤ 3 s wait) → MB release‑group search (Album/EP) → merge by MBID | US‑016, NFR‑062 |
| Search (offline, or MB down) | Local only; `external_status = offline \| unavailable` | DR‑24 |
| Open an unstored MBID | Lookup with `inc=artist-credits+genres` → type check → one transaction (artists, genres, album, stats row) | US‑013 |
| Stale record (> 30 days) | Served immediately; deduplicated Celery refresh using the same limiter; no scheduled bulk jobs | FR‑020, EXT‑005 |
| Artist discography (Should) | Browse release groups (`type=album|ep`, `limit=100`) → stubs | US‑015 |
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

### 7.2 Main user flow: search album → rate/review → feed → notification

Source: `diagrams/07-seq-main-user-flow.mmd`.

<!-- include: diagrams/07-seq-main-user-flow.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — main flow: search album -> rate/review -> follower's feed -> notification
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
    C->>DB: activity JOIN follow JOIN user_profile, keyset, LIMIT 21
    C->>DB: batch-load reviews, albums, liked_by_me
    C-->>B: 200 items (Ann's REVIEW first)

    B->>G: PUT /api/v1/reviews/{id}/like
    G->>C: forward
    C->>DB: one transaction: insert review_like, like_count + 1, insert outbox core.like.created.v1
    C-->>B: 204
    C->>W: on_commit: enqueue relay
    W->>DB: SELECT unpublished outbox FOR UPDATE SKIP LOCKED
    W->>Q: publish to musicbox.events (publisher confirm)
    W->>DB: mark published
    Q->>N: deliver from notif.core-events
    N->>M: insert processed_event (duplicate: ack and stop)
    N->>N: recipient = review author (Ann), not self
    N->>M: insert notification if dedupe_key absent
    N-->>Q: ack

    loop every 60 s while the tab is visible
        A->>G: GET /api/v1/notifications/unread-count
        G->>N: forward
        N-->>A: 200 {count: 1}
    end
    A->>G: GET /api/v1/notifications
    G->>N: forward
    N-->>A: 200 LIKE by Ben on your review
```
<!-- end include -->

If the Notification Service or RabbitMQ is down, steps up to the like still succeed. The event waits in the outbox or queue and the notification appears when the service is back (evaluation scenario, B‑52).

---

## 8. Local Docker Deployment

Source: `diagrams/08-docker-deployment.mmd`. Mechanism: ADR‑0008.

<!-- include: diagrams/08-docker-deployment.mmd (generated copy — edit the .mmd file, then re-copy) -->
```mermaid
%% Musicbox 2.0 — local Docker Compose deployment (default profile = prod targets)
%% Revised 2026-12-01 to match compose.yaml: split migrate/seed jobs, rabbitmq 4.1, identity-avatars volume, RabbitMQ UI only via compose.dev.yaml. Mailpit stays a planned (Could) container and is not in compose.yaml.
flowchart TB
    subgraph host["Developer machine — Docker Engine / Desktop"]
        port8080(["localhost:8080"])
        port15672(["localhost:15672<br/>(compose.dev.yaml only)"])
        port8025(["localhost:8025<br/>(planned, not in compose)"])

        subgraph edge["network: edge"]
            gateway["gateway<br/>nginx + built SPA"]
        end

        subgraph apps["network: edge + backend"]
            identity["identity<br/>gunicorn + uvicorn workers"]
            coreapi["core-api<br/>gunicorn (Django WSGI)"]
            notification["notification<br/>uvicorn + consumer"]
            coreworker["core-worker<br/>celery worker -B"]
        end

        subgraph backend["network: backend (internal: true)"]
            coreconsumer["core-consumer<br/>manage.py consume_events"]
            postgres[("postgres:17")]
            mysql[("mysql:8.4")]
            mongo[("mongo:8.0")]
            redis[("redis:7.4")]
            rabbitmq{{"rabbitmq:4.1-management"}}
            mailpit["mailpit<br/>(planned Could, not in compose)"]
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
    port8025 -.-> mailpit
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
    notification --> mongo
    notification --> redis
    notification --> rabbitmq
    notification -.-> mailpit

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
| `gateway` | Nginx + SPA build (multi‑stage) | **8080** | identity, core‑api, notification | `GET /healthz` |
| `identity` | FastAPI on gunicorn + uvicorn workers; the outbox relay runs as a lifespan task | — | postgres, redis, rabbitmq, migrate | `/health/ready` |
| `core-api` | Django on gunicorn (3 workers) | — | mysql, redis, rabbitmq, identity, migrate | `/health/ready` |
| `core-worker` | Celery worker with embedded beat (`-B`) | — | as core‑api | `celery inspect ping` |
| `core-consumer` | `manage.py consume_events` (identity events) | — | as core‑api | heartbeat file |
| `notification` | FastAPI + aio‑pika consumer (lifespan) | — | mongo, redis, rabbitmq, identity | `/health/ready` |
| `postgres` / `mysql` / `mongo` / `redis` / `rabbitmq` | official images (17 / 8.4 / 8.0 / 7.4 / 4‑management) | none (dev override maps 5433/3307/27018/6380/15672) | — | native ping |
| `migrate`, `seed` | one‑off jobs (service images) | — | databases → migrate → seed | exit code 0 |
| `mailpit` | *planned (Could, email channel), not in `compose.yaml`* | 8025 | — | — |

*Implementation note (2026-12-01):* `compose.yaml` splits the one‑off jobs into `migrate-identity`, `migrate-core`, `seed` (bootstrap admin) and `seed-catalog` (offline fixtures); *update 2026-12-02:* demo users and content come from `seed-demo` and `seed-demo-content` (Compose profile `demo`, run by `make seed`). RabbitMQ is `4.1-management`; its UI port 15672 and the datastore ports are published only by `compose.dev.yaml`. Three `*-tests` services run under the `test` profile. No `mailpit` or `k6` service exists yet.

**Totals (design):** 11 long‑running containers + 2 one‑off jobs (+ Mailpit optionally). As implemented: 11 long‑running containers + 4 one‑off jobs, no Mailpit. Networks: `edge` (gateway + APIs + `core-worker`, which needs outbound access for live catalog refreshes) and `backend` (`internal: true`, every container except the gateway). RAM ≈ 2–3 GB **[A]**, to be measured in P4‑02.

Commands: `cp .env.example .env && docker compose up --build` (prod targets, offline catalog, demo data). Dev: `docker compose -f compose.yaml -f compose.dev.yaml up` (bind mounts, autoreload, datastore ports exposed). *Correction (2026-12-01):* the dev override has no Vite service behind the gateway; the SPA dev server runs on the host with `MUSICBOX_GATEWAY_URL=http://localhost:8080 npm run dev`, which proxies `/api` and `/media` to the gateway.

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
| R1 | **Schedule overrun.** Estimated ≈ 89–117 days vs ≈ 85–95 days capacity (`implementation-plan.md` §8) | **High / High** | Deferred items fixed up front; vertical slice first; end‑of‑M1 checkpoint with the monolith fallback (ADR‑0001 §6); confirm capacity A‑01 now |
| R2 | Eventual‑consistency bugs (missing projection, out‑of‑order or duplicate events) | Medium / Medium | Lazy upsert, version checks, inbox, contract tests, B‑52 scenarios |
| R3 | Feed performance on MySQL for large follow sets | Medium / Medium | Activity table + indexes; EXPLAIN on D‑1; fan‑out experiment as fallback |
| R4 | MusicBrainz throttling while recording fixtures or in demos | Medium / Low | Global limiter; offline default; fixtures recorded once |
| R5 | Shared Redis as a single point of failure for auth | Low / High (locally) | Health checks; fail‑closed writes; documented trade‑off |
| R6 | Two frameworks double the tooling | Medium / Low | Shared library; identical Ruff/mypy config; one Make interface |
| R7 | Laptop resources (11 containers + Playwright + k6) | Medium / Medium | Measure in P4‑02; memory limits; stop the SPA during load tests |
| R8 | **Similarity to the restricted legacy code** (same service split, same author) | Medium / High | A deliberately different implementation style + a measured similarity check (`implementation-plan.md` §6, B‑53, NFR‑083) |
| R9 | Supervisor rejects the domain/notification changes | Low / Medium | Send `diploma-alignment.md` early; email channel available as a Could |
| R10 | Library churn (React 19, Router 7, Storybook majors) | Low / Low | Pin at P4‑01; upgrade only between milestones |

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
| Email channel (Could) | ≈ 1 d | In‑app only |

---

## 11. Confirmed Facts vs Assumptions

**Confirmed [C]:** the thesis title and named stack (`Praca dyplomowa.docx`); the legacy split, defects and missing frontend (LEGACY); requirements, roles and backlog (Phase 2); version facts checked 2026‑10‑18 (`tech-stack.md`); MusicBrainz policies (`requirements.md` §9.1).

**Proposed decisions [D]:** everything in §1, the ADRs, and the companion documents.

**Assumptions [A]:** capacity ≈ 85–95 days (A‑01, **unconfirmed — the most important open input**); the faculty accepts a description update without a title change, and allows a title change if the fallback is needed; the laptop runs 11 containers in ≈ 2–3 GB; the new repository location (`implementation-plan.md` §2); Cover Art Archive hot‑linking is acceptable for a local demo (A‑05); the internship agreement terms are unknown (OQ‑01).
