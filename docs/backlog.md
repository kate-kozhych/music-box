# Musicbox 2.0 — Prioritised Implementation Backlog (MVP)

| Item | Value |
|---|---|
| Version / status | **0.2** — updated after the Phase 3 architecture decisions (ADR‑0001…0008). Draft |
| Related | `requirements.md` (US, FR, NFR IDs), `permission-matrix.md`, `implementation-plan.md` (order, interfaces, dependencies), `architecture.md` |
| Team | 1 developer |

**Change log**

| Version | Change |
|---|---|
| 0.1 (Phase 2) | Initial backlog, architecture‑neutral |
| 0.2 (Phase 3) | Added the microservice items B‑46…B‑49, B‑51, B‑52. Resized B‑02 (M → L) and B‑04 (M → S, content moved to B‑46). Moved notifications into the Notification Service (B‑29, B‑30, B‑51). B‑06 now includes JWKS and Redis auth state. **Deferred** B‑17, B‑31 and the partial features listed in §5. Raised B‑10 (avatars) and B‑28 (explore feed) to **Must**, because both are commitments in the submitted thesis description. Added the end‑of‑M1 checkpoint. Recomputed §6 |
| 0.2 + note (2026‑12‑02) | Author's target‑scope decision: B‑17 and B‑31 moved from Deferred to target‑mandatory (planned); B‑53 added (new‑follower email). None of the three is implemented |
| 0.2 + note (2026‑12‑03) | B‑53 revised: Amazon SES SMTP (sandbox, one allowed recipient) replaces Mailpit; no Compose change. Still planned, not implemented |
| 0.2 + note (2026‑12‑04) | B‑17, B‑31 and B‑53 implemented and tested; B‑53 is disabled by default and its real SES sandbox demonstration has not been run. Top‑rated Discover ranking added to C06 (`planned-features.md` §3A). Live discography browse (AQ‑1) not implemented |
| 0.2 + note (2026‑12‑08) | Author decisions EQ‑2, EQ‑5…EQ‑10, SQ‑1, SQ‑2, AQ‑1, AQ‑2 recorded; B‑54 (email opt‑out) added, planned, not implemented |
| 0.2 + note (2026‑12‑09) | B‑54 implemented and tested. Fix outside the backlog items: the embedded Celery beat in `core-worker` no longer stores its schedule in a SQLite file (intermittent `locking protocol` crash stopped the outbox sweep; `architecture.md` §8) |

---

## 1. Legend

**Complexity:** **S** ≈ 0.5–1 day · **M** ≈ 2–3 days · **L** ≈ 4–6 days (focused development days, tests included).

**Priority:** Must / Should / Could as in `requirements.md`. **Deferred** = removed from the MVP plan up front (post‑MVP, only if time allows), so it doesn't count in §6.

**Service:** **ID** Identity · **CO** Musicbox Core · **NO** Notification · **GW** Gateway · **FE** Frontend · **X** cross‑cutting.

---

## 2. Milestones

**Implementation update (2026-11-26):** M1–M5 backend functionality is implemented on `feat/feed-notifications` (M5 baseline `45fd01c`). This is not a declaration that all exit/evaluation gates passed. The offline catalog has 278 recorded MusicBrainz albums / 110 artists. B-32 is partial and uncommitted; B-33–B-39 and M7 work remain. B-40/D-1 and k6 performance/latency evidence are not delivered. The public popular-album endpoint C06 is an approved addition. See `backend-handoff.md` for operational caveats and validation provenance. Replies, favourites, artist pages, user search and role changes remain deferred.

**Implementation update (2026-12-01):** the backend work above was merged into `main` as PR #5 (`0fc9903`), together with B-32. B-33–B-37 (accounts/profiles/settings, search and album pages, ratings/reviews/diary, posts/feeds/interactions, notifications) were merged into `main` on 2026-12-01 (`948c298`); B-38 (admin moderation UI) is implemented on the unmerged branch `feat/frontend-admin-moderation`; *superseded:* the earlier sentence "B-32 is partial and uncommitted; B-33–B-39 … remain". B-39 and all M7 items (B-40…B-45, B-52) remain. Implemented is not the same as accepted: M6's exit criterion ("every Must story usable, responsive and accessible") has not been evaluated, and the evidence and its limits are listed in `documentation-audit.md`.

| # | Milestone | Exit criterion | Items |
|---|---|---|---|
| M0 | Gate (parallel) | Supervisor reply to `diploma-alignment.md` §5 | B‑00 |
| M1 | Foundation, authentication and messaging spine | `docker compose up` green. Register/login/refresh/logout work. **Vertical slice:** register → projection → follow → FOLLOW notification, with tests. **Checkpoint passed** (§4) | B‑01…B‑11, B‑46…B‑49, B‑51 |
| M2 | Music catalog and search | Offline fixtures + rate‑limited live adapter; album search and album page APIs | B‑12…B‑16, B‑18 |
| M3 | Ratings, reviews and listening diary | Music logging with aggregates | B‑19…B‑22 |
| M4 | Posts and social interactions | Posts, comments, likes, moderation | B‑23…B‑26 |
| M5 | Unified feed and notifications | Home + explore feeds meet their functional criteria; all notification types | B‑27…B‑30 |
| M6 | Frontend completion and integration | Every Must story usable, responsive and accessible | B‑32…B‑39 |
| M7 | Testing, evaluation and documentation | Every gate in `requirements.md` §11 measured | B‑40…B‑45, B‑52 |

**B‑32 (frontend skeleton) starts right after M1**, and each screen is built right after its backend milestone.

---

## 3. Backlog

| ID | Svc | Feature / task | Stories | Priority | Depends on | Order | Size | Notes |
|---|---|---|---|---|---|---|---|---|
| **B‑00** | X | **Supervisor approval** of the scope update | — | Must | — | 0 (parallel) | S | Don't wait for it to start M1 |
| **M1 — Foundation, authentication and messaging spine** |||||||||
| B‑01 | X | Monorepo skeleton, tooling configs, lockfiles, pinned versions, `.env.example`, Makefile | US‑047 | Must | Phase 3 ADRs | 1 | S | Structure: `implementation-plan.md` §2 |
| B‑02 | X | **One Compose project**: 5 datastores, 3 services, worker, consumer, gateway, migrate/seed jobs, health‑gated start, dev override, networks, volumes | US‑044, US‑046 | Must | B‑01 | 2 | **L** | Was M; 11 containers now (ADR‑0008) |
| B‑03 | X | CI: lint, type check, three service test jobs with service containers, migration‑drift checks, coverage gates | US‑047 | Must | B‑01 | 3 | S | No secrets (NFR‑026) |
| B‑46 | X | **`musicbox-common`**: problem details + error codes, JSON logging + request ID, cursor codec, event envelope + payload models, JWKS client, token verifier, Redis auth‑state reader, permission map; Django + FastAPI adapters | NFR‑070…072, NFR‑031…033 | Must | B‑01 | 4 | M | No models, no business rules |
| B‑47 | GW | Gateway: Nginx routing, SPA hosting, `/media`, headers, body limits, request ID | US‑041, NFR‑037 | Must | B‑02 | 5 | S | — |
| B‑04 | X | Service shells: typed settings (fail fast), health endpoints, test network guard, app factories | NFR‑027, NFR‑036, US‑046 | Must | B‑46 | 6 | S | Was M; the shared parts moved to B‑46 |
| B‑05 | ID | Accounts slice: registration, login by username/email, Argon2id, password policy, generic errors | US‑001, US‑002 | Must | B‑04 | 7 | M | Preserve the policy and the identifier rule |
| B‑06 | ID | Sessions slice: EdDSA keys + JWKS, access tokens, opaque refresh families with rotation and reuse detection, logout, Redis auth‑state writer, login throttle | US‑003, US‑008 (revocation) | Must | B‑05 | 8 | M | ADR‑0005 |
| B‑07 | X | RBAC permission map + ownership policy helpers + **permission‑test harness** keyed by matrix rows | permission matrix | Must | B‑06 | 9 | M | Grows with each item (NFR‑022) |
| B‑48 | X | **Messaging spine**: outbox tables + relays (Identity asyncio, Core Celery, `SKIP LOCKED`), topology declaration (quorum queues, DLX), consumer framework with inbox/idempotency, **event contract tests** | NFR‑079, NFR‑081, NFR‑082 | Must | B‑46, B‑02 | 10 | M | Contract tests folded in (was planned separately) |
| B‑49 | CO, NO | User projections: Core `users` app (handlers + lazy upsert from claims), Notification `user_snapshots` | US‑004 | Must | B‑48, B‑06 | 11 | M | Version‑checked updates |
| B‑11 | CO | Follow/unfollow + followers/following lists; `core.follow.created` via outbox | US‑010, US‑011 | Must | B‑49, B‑07 | 12 | M | Preserve idempotency and first‑follow‑only notification |
| B‑51 | NO | Notification Service skeleton: FastAPI + consumer + Mongo indexes; FOLLOW rule; list + unread‑count endpoints | US‑036 (FOLLOW), US‑037 | Must | B‑48, B‑49 | 13 | S | **Completes the vertical slice → checkpoint (§4)** |
| B‑08 | ID | Admin bootstrap CLI (env‑driven, idempotent) | US‑040 AC1–2 | Must | B‑05 | 14 | S | — |
| B‑09 | ID, CO | Account endpoints (`/account` get/patch, password, delete → event) + Core public profile endpoint | US‑004, US‑005, US‑008, US‑009 | Must / Should (US‑008/009) | B‑07, B‑49 | 15 | M | Deletion cleanup in Core finished in M5 |
| B‑10 | ID | Avatars: storage port, local adapter, validation (magic bytes, 2 MB) | US‑006 | **Must** (thesis commitment) | B‑09 | 16 | S | S3 adapter Could (NFR‑009) |
| **M2 — Music catalog and search** |||||||||
| B‑12 | CO | Catalog model: album (release group), artist, genre, credits, stats row, binary UUIDs, FULLTEXT | US‑013 | Must | B‑04 | 17 | M | `database-design.md` §3 |
| B‑13 | CO | MusicBrainz adapter: User‑Agent, global Redis limiter, timeouts, retries, circuit breaker (Should), respx fixtures; Cover Art URL resolver | US‑013, US‑016 | Must | B‑12 | 18 | L | External dependency (EXT‑001…007) |
| B‑14 | CO | Offline mode + fixture dataset (≥ 200 albums, no cover images) + fixture recording script | US‑014, US‑045 (catalog) | Must | B‑12 | 19 | M | Placeholders instead of images (US‑014 AC5 v0.2) |
| B‑15 | CO | Album search API (local FULLTEXT + cached external merge, degraded mode) | US‑016 | Must | B‑13, B‑14 | 20 | M | — |
| B‑16 | CO | Album page API: on‑demand import, lazy refresh task, viewer state, attribution | US‑013, US‑017 | Must | B‑15 | 21 | M | — |
| B‑18 | CO | Attribution + licence notice data | US‑017 AC6 | Must | B‑16 | 22 | S | "Listen on" links and genre browsing **Deferred** |
| B‑17 | CO, FE | Artist page API ~~(Core only)~~; *2026‑12‑02:* API + page + linked album credit, minimal scope | US‑015 | ~~**Deferred**~~ **Target‑mandatory** (2026‑12‑02) · **Done 2026‑12‑04** (minimal scope; no live discography browse, no genres) | B‑16 | — | S | ~~Post‑MVP~~ `planned-features.md` §3; live discography browse is AQ‑1 |
| **M3 — Ratings, reviews and listening diary** |||||||||
| B‑19 | CO | Ratings + album stats (in‑transaction counters, rebuild task) | US‑019 | Must | B‑16, B‑07 | 23 | M | DR‑10…13 |
| B‑20 | CO | Reviews (one per album, optional rating, lists recent/popular) + domain events | US‑020…022 | Must | B‑19 | 24 | M | DR‑14, DR‑15 |
| B‑21 | CO | Diary (rating snapshot → album rating, monthly view, re‑listen, private visibility) | US‑023…026 | Must / Should (US‑026) | B‑19 | 25 | M | DR‑12, DR‑16, DR‑17 |
| B‑22 | CO | Profile counts and ratings tab | US‑004 | Must | B‑09, B‑20, B‑21 | 26 | S | Favourites (US‑007) **Deferred** |
| **M4 — Posts and social interactions** |||||||||
| B‑23 | CO | Posts CRUD (optional album) + domain events | US‑027…029 | Must | B‑07, B‑12 | 27 | M | Author‑bound model |
| B‑25 | CO | Comments on posts and reviews; edit/delete; "[deleted]" placeholders; `core.comment.created` | US‑033, US‑035 AC1 | Must | B‑20, B‑23 | 28 | M | Replies (US‑034) and content‑owner deletion (US‑035 AC2) **Deferred** |
| B‑24 | CO | Likes (per‑type tables), counters, `liked_by_me`, `core.like.created` | US‑032 | Must | B‑25 | 29 | M | — |
| B‑26 | CO, ID | Moderation: hide/restore + log (Core); block/unblock + admin list (Identity); visibility rules in every selector; `core.content.removed/restored` | US‑038, US‑039 | Must | B‑20…B‑25 | 30 | M | Role change (US‑040 AC3) **Deferred** |
| **M5 — Unified feed and notifications** |||||||||
| B‑27 | CO | Home feed: activity writes per DR‑31, keyset query, enrichment without N+1, indexes, ≥ 90 % coverage | US‑030 | Must | B‑11, B‑19…B‑26 | 31 | L | ADR‑0007 |
| B‑28 | CO | Explore (global) feed + type filter | US‑031 | **Must** (thesis: "globalna tablica") | B‑27 | 32 | S | — |
| B‑29 | NO | Notification rules for LIKE/COMMENT (REPLY when replies are built), cleanup on content removal/user deletion; Core deletion cleanup task | US‑036, US‑009 | Must | B‑24, B‑25, B‑51 | 33 | M | DR‑40…45 |
| B‑30 | NO | Mark one/all as read; actor join from snapshots | US‑037 | Must | B‑29 | 34 | S | — |
| B‑31 | CO, FE | User search ~~(Core only)~~; *2026‑12‑02:* API + People tab on `/search` | US‑012 | ~~**Deferred**~~ **Target‑mandatory** (2026‑12‑02) · **Done 2026‑12‑04** | B‑09 | — | S | ~~Post‑MVP~~ `planned-features.md` §2 |
| B‑53 | X (common, ID, NO, Compose) | *(new 2026‑12‑02)* Email to the followed user on a new follow: private contact event, Notification contacts + email jobs + SMTP sender with retries, ~~Mailpit for the demo, external SMTP by settings~~ *2026‑12‑03:* Amazon SES SMTP with TLS, allow‑list of recipients (one demo address in the SES sandbox), settings and `.env.example` keys, README section; no Compose change; test of the resend window after a stop between SES acceptance and `sent` (`planned-features.md` §1.6; written and passing 2026‑12‑04) | US‑048 (FR‑083) | **Target‑mandatory** · **Implemented and tested 2026‑12‑04** (fake sender, local SMTP stub; disabled by default); real SES sandbox demonstration **not run** | B‑11, B‑51 | — | M | `planned-features.md` §1; open questions EQ‑2, EQ‑5…EQ‑10 |
| B‑54 | NO, FE | *(new 2026‑12‑08)* Email opt‑out: per‑user setting "Email me when someone follows me" (default on), own‑user endpoint, Settings toggle, sender skip `recipient_opted_out` | US‑048 AC9 (FR‑083) | **Target‑mandatory** · **Done 2026‑12‑09** | B‑53 | — | S | `planned-features.md` §1.10; author decision EQ‑2 |
| **M6 — Frontend completion and integration** |||||||||
| B‑32 | FE | Skeleton: routing, layout, tokens, three generated RTK Query APIs, auth with single‑flight refresh, shared states, Storybook setup | US‑041…043, US‑003 AC7 | Must | B‑06 (after M1) | 35 | L | — |
| B‑33 | FE | Auth, profile, settings, avatar, followers/following screens | US‑001…011 | Must | B‑32, B‑09…B‑11 | 36 | M | — |
| B‑34 | FE | Search and album screens, attribution | US‑013, US‑014, US‑016, US‑017 | Must | B‑32, B‑15, B‑16 | 37 | M | — |
| B‑35 | FE | Rating control, review editor/list, diary | US‑019…026 | Must | B‑32, B‑19…B‑21 | 38 | L | — |
| B‑36 | FE | Composer, post detail, home + explore feeds, likes, comments | US‑027…033, US‑035 | Must | B‑32, B‑23…B‑28 | 39 | L | — |
| B‑37 | FE | Notifications UI (badge, list, 60 s polling) | US‑036, US‑037 | Must | B‑32, B‑30 | 40 | S | — |
| B‑38 | FE | Admin UI: hide/restore, moderation log, user list, block/unblock | US‑038, US‑039 | Must | B‑32, B‑26 | 41 | M | Role‑change UI Deferred |
| B‑39 | FE | Responsive + accessibility pass | US‑041…043 | Must | B‑33…B‑38 | 42 | M | NFR‑050…056 |
| **M7 — Testing, evaluation and documentation** |||||||||
| B‑40 | X | Full demo seed across services + deterministic D‑1 generator with projection backfill | US‑045 | Must | M3–M5 | 43 | M | `database-design.md` §5 |
| B‑41 | X | E2E suite (≥ 8 flows, axe) against the Compose stack | NFR‑024, NFR‑051 | Must | M6 | 44 | M | — |
| B‑52 | X | Distributed‑flow scenarios: block/delete propagation, Notification down → recovery, duplicate delivery; event latency measurement (NFR‑081/082) | NFR‑079, NFR‑081, NFR‑082 | Must | B‑41 | 45 | S | Reduced from M: two scenarios automated, the rest scripted |
| B‑42 | X | Performance evaluation (k6 LP‑1/LP‑2, EXPLAIN, index experiment) | NFR‑010…015 | Must (NFR‑010) | B‑27, B‑40 | 46 | M | — |
| B‑43 | X | Accessibility audit + security checks (ZAP, audits, gitleaks) | NFR‑037, NFR‑040, NFR‑051 | Must | B‑39 | 47 | S | — |
| B‑45 | X | Documentation, ADR finalisation, clean‑machine README check | NFR‑001, NFR‑006, NFR‑078 | Must | all | 49 | M | — |

**Implementation update (2026-12-02):** B‑38 and B‑39 are committed on the local branch `feat/frontend-admin-moderation` together with B‑40 (demo seed, D‑1 generator) and B‑41 (Playwright suite); ~~none of it is pushed or merged.~~ *Update (2026-12-02, evening):* `feat/frontend-admin-moderation`, `test/demo-seed-e2e` and `docs/acceptance-prep` were merged into `main` with merge commits `8713d1d`, `4e4ab10` and `b4b2569`, followed by the documentation commit `31440ae`; `origin/main` pointed to `31440ae` when this note was written. GitHub Actions results for these commits were not checked. B‑42 (k6) and B‑43 (security checks) were not done; NFR‑010…015 and NFR‑081/082 are unmeasured. Validation and limitations: `evaluation/acceptance.md`.

**Final completion phase (2026-12-02):** Pass 1 = B‑40 demo seed and D‑1 generator, B‑41 browser suite, failure/recovery scenarios (`docs/evaluation/pass1.md`). The planned Pass 2 (performance and propagation measurements, B‑42/NFR‑081/082, limited security checks B‑43) and Pass 3 were replaced on 2026-12-02 by acceptance preparation: one feed-latency investigation, a final test run, startup instructions, the author's manual checklist and documentation reconciliation (`evaluation/acceptance.md`, `acceptance/`). B‑42 and B‑43 were not carried out.

---

## 4. End‑of‑M1 Checkpoint (mandatory)

After B‑51, compare actual days spent on M1 with the estimate (M1 lower bound ≈ 23.5 days, midpoint ≈ 32 days). Project the remaining milestones with that ratio.

- **Projected Must scope ≤ 110 % of the available capacity** → continue with microservices.
- **Projected scope > 110 %** → apply the further reductions in `architecture.md` §10.2 first. If that's still > 110 % → **ask the supervisor about the modular‑monolith fallback** (ADR‑0001 §6, `diploma-alignment.md` §4).

**Status: pending.** B‑48/B‑49/B‑51 code for the vertical slice (register → Core projection → follow → FOLLOW notification) is implemented, but the checkpoint itself is not evaluated: no actual effort log and no confirmed capacity figure exist yet, although Compose and gateway smoke have now been exercised end to end. Fill in the real day counts before comparing them with the estimate above — do not infer them from this entry.

---

## 5. Deferred Up Front, and the Remaining Cut Line

*Target scope decision (author, 2026-12-02):* artist page (B‑17, minimal), user search (B‑31) and the new‑follower email (B‑53, new) are mandatory for the target version. *2026‑12‑04:* all three are implemented (B‑53 disabled by default, its SES demonstration pending); they are not counted in the historical §6 totals. The list below is kept as the Phase 3 deferral record; for B‑17 and B‑31 it is superseded by this decision.

**Deferred now** (not counted in §6): ~~artist page (B‑17), user search (B‑31),~~ favourites (US‑007), comment replies (US‑034), content‑owner comment deletion (US‑035 AC2), role‑change API/UI (US‑040 AC3), "listen on" links and genre browsing (FR‑027/028), S3 adapter, usability study (NFR‑057), Lighthouse budget (NFR‑017).

**Kept despite being cheap to cut**, because they're thesis commitments: avatars (B‑10), explore/global feed (B‑28).

**Remaining cut line if needed:** (1) change password + delete account (US‑008/009 → post‑MVP); (2) circuit breaker and refresh‑reuse detection; (3) the email channel is already Could *(superseded 2026‑12‑02: the new‑follower email is target‑mandatory, B‑53)*; (4) the simplifications in `architecture.md` §10.2.

**Never cut:** permission tests (B‑07), offline mode (B‑14), feed performance (B‑42), E2E (B‑41), documentation (B‑45).

---

## 6. Effort Summary

These are the original manual-development estimates, retained for historical comparison. AI-assisted delivery uses measured progress and acceptance evidence; the estimated 85–95 days is not a hard implementation cap and does not by itself justify cutting required scope. Actual effort/capacity inputs for the checkpoint remain unavailable.

Sizes converted at S = 1, M = 2.5, L = 5 days (midpoint), and S = 0.5, M = 2, L = 4 (lower bound). Deferred items are excluded.

| Milestone | S | M | L | Lower bound (d) | Midpoint (d) |
|---|---|---|---|---|---|
| M0 | 1 | 0 | 0 | 0.5 | 1 |
| M1 | 7 | 8 | 1 | 23.5 | 32 |
| M2 | 1 | 4 | 1 | 12.5 | 16 |
| M3 | 1 | 3 | 0 | 6.5 | 8.5 |
| M4 | 0 | 4 | 0 | 8 | 10 |
| M5 | 2 | 1 | 1 | 7 | 9.5 |
| M6 | 1 | 4 | 3 | 20.5 | 26 |
| M7 | 4 | 4 | 0 | 10 | 14 |
| **Total** | **17** | **28** | **6** | **≈ 88.5** | **≈ 117** |

*The sizes and day counts in this section are the original Phase 3 estimates for one developer working manually. They are kept as historical planning data; they are not deadlines for AI-assisted development, and no actual effort log exists yet to compare them with.*

**Interpretation (honest):**

- Against the assumed capacity of **≈ 85–95 days (A‑01, unconfirmed)**, the plan fits **only if most items land near their lower bounds**. At midpoints it's ≈ 23 % over the upper end of the capacity.
- A **modular monolith** with the same scope comes to ≈ 79–104 days (without B‑46, B‑47, B‑48, B‑49, B‑51, B‑52, and with B‑02 as M). **Keeping the microservice title costs ≈ 10–13 days.**
- Partial deferrals inside M items (replies, favourites, role change, links) aren't reflected in the sizes. Expect those items near their lower bounds.
- **Action:** confirm your real capacity now. If it's ≤ 90 days, discuss the fallback with the supervisor **at the start of Phase 4**, not at the checkpoint.
