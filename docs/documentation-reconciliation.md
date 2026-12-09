# Documentation reconciliation with the code

| Item | Value |
|---|---|
| Date | 2026-12-02 |
| Code state compared | `main` at `31440ae` ("documentation correction"), equal to `origin/main` when checked; it includes the merges `8713d1d`, `4e4ab10` and `b4b2569`. The working tree had only the untracked `AGENTS.md` and `CLAUDE.md`, which were not changed |
| Scope | `README.md`, `docs/architecture.md`, `docs/api-design.md`, `docs/database-design.md`, `docs/requirements.md` (notes only), `docs/implementation-plan.md`, `docs/backlog.md`, `docs/backend-handoff.md`, `docs/adr/`, `docs/diagrams/`, `docs/evaluation/acceptance.md`, `docs/evaluation/pass1.md` |
| Not changed | Application code, tests, dependencies, Compose files, `Makefile` commands (only the `up-dev` help text was corrected, with the author's permission), generated contracts, `AGENTS.md`, `CLAUDE.md`, `frontend/CLAUDE.md`, the sibling `thesis/` folder |
| Earlier audit | `documentation-audit.md` (2026-12-01); its open decisions D1–D5 are not resolved here, except that the author's target‑scope decision of 2026‑12‑02 (§6) settles D2 and the user‑search part of D5 |

**Method.** Each claim was checked against the code named in the evidence column. Where a test is cited, its body was read to confirm what it asserts. **No test suite, stack or browser was run for this reconciliation**; a cited test is evidence that the behaviour is specified, not that it passed today. The last reported runs are in `evaluation/acceptance.md` (on `06d9c47`). Historical text was kept: superseded statements are struck through or followed by a dated *As implemented*, *Correction* or *Update* note. Requirement targets were not changed.

Paths below are relative to the repository root. `common/` means `packages/musicbox-common/src/musicbox_common/`, `core/` means `services/core/src/musicbox_core/`, `identity/` means `services/identity/src/identity/` and `notifier/` means `services/notification/src/notifier/`.

---

## 1. Issues, evidence and corrections

| # | Issue | Evidence in code | Documents corrected | Remaining questions |
|---|---|---|---|---|
| 1 | JWKS was described as fetched on start‑up, retried with backoff and "not on the request path" | `common/auth/tokens.py` `JwksClient`: no start‑up call; first `get_key` fetches (`_fetched_at = -inf`); TTL 3600 s; refetch only if ≥ 10 s since the last **successful** fetch; 3 s timeout under a lock; a failed fetch keeps old keys and does not update `_fetched_at`. `core/apps/platform/auth.py` and `notifier/app.py` build it lazily with defaults. Identity uses `StaticKeyProvider` (`identity/bootstrap.py`). Tests read: `packages/musicbox-common/tests/test_jwks_client.py` (first lookup fetches, cache hit, one refetch per interval, failure keeps keys) | `architecture.md` §2 notes; ADR‑0004 and ADR‑0005 implementation notes; diagrams 01 and 06 | While Identity is unreachable, every request that needs a fetch retries it (one at a time per process, 3 s each); no test covers repeated failures. The 10 s limit does not bound a series of failures. Retry limiting after a failed fetch is a proposed resilience improvement (decision A5) |
| 2 | Password change was listed as writing `revoked_before` to Redis | `identity/accounts/handlers.py` `change_password`: only `revoke_all_for_account(..., keep_family=cmd.session_id)`; no `AuthStateWriter`. Tests read: `services/identity/tests/api/test_password.py` (`test_other_sessions_are_revoked_and_the_current_one_survives`, `test_the_current_access_token_keeps_working`) | `architecture.md` §5 table; ADR‑0005 note; `api-design.md` §4.1; `requirements.md` clarification | No test asserts that *other* sessions' access tokens keep working; this is from code reading. NFR‑032 does not list password change. Immediate revocation of other sessions is a proposed security improvement (decision A1) |
| 3 | "If Redis is down: fail closed for writes and admin endpoints, fail open for public reads" did not match the code | Core `core/apps/platform/authentication.py`: `fail_open=request.method in SAFE_METHODS` (`GET`, `HEAD`, `OPTIONS`). Notification `notifier/auth.py`: `GET`, `HEAD`. Identity `identity/web.py`: `fail_open=False`. Throttles in `identity/sessions/store.py` swallow `RedisError`. Logout uses `lenient_principal` (no state check). Tests read: `packages/musicbox-common/tests/test_auth_state.py` (reader fails closed by default, open on request); `services/identity/tests/api/test_account_deletion.py` (Redis down before commit → 503) | `architecture.md` §5 (per‑service table and consequences); ADR‑0005 note; diagram 06 | During an outage Core and Notification serve authenticated and admin `GET`s (private diary, home feed, inbox, `GET /admin/moderation/log`) to tokens that may be revoked, for up to 15 min. No service test checks the per‑method choice. Preferred future direction: fail closed for requests needing a valid session, public unauthenticated reads stay available; not implemented (decision A2) |
| 4 | Logout order in diagram 06 put the Redis deny‑list before the refresh revocation | `identity/sessions/handlers.py` `logout`: revoke family + commit, then `deny_jti`; exceptions are logged, response is still `204` | Diagram 06; `architecture.md` §5 table | — |
| 5 | Account deletion in Identity described as "one transaction" including the avatar | `identity/accounts/handlers.py` `delete_account` (docstring and code): flush → Redis `deleted` before commit (`503` on error) → commit → restore Redis on failure → avatar removed after commit. `identity/kernel/outbox.py` `anonymize_user` rewrites `registered`/`profile_updated` payloads | `database-design.md` §2; `architecture.md` §5 table | US‑009 AC1 says the avatar is removed in the same transaction; the code removes it after the commit and may leave an orphan file. Recorded as a deviation from the literal wording; requirement unchanged (decision A3) |
| 6 | Core outbox: ADR‑0010 said Core keeps historical interaction payloads for replay; erasure order and batch sizes were wrong | `core/apps/platform/outbox.py` `erase_events_about` deletes `core.follow/like/comment.created` rows (published or not) naming the user in `follower_id`, `followee_id`, `liker_id`, `author_id` or `target_owner_id`. Steps registered in `*/apps.py`, run reversed in `core/apps/users/erasure.py`: likes → comments → outbox events → follows → posts → diary → reviews → ratings → profile. Batches 1,000; posts/reviews 100. Posts/reviews announce `core.content.removed.v1` (`platform/content.py`). Sweep every 15 s (`core/config/settings/base.py`). Test read: `services/core/tests/integration/test_erasure.py` `test_dr45_erased_content_is_announced_and_excerpts_leave_the_outbox` | ADR‑0010 limits (struck sentence + correction); `database-design.md` §3.2 | — |
| 7 | Replay limits after erasure were not stated | `core/apps/platform/replay.py`: `REPLAYABLE` = like, comment, content removed/restored; only UUIDv7 originals; reads retained outbox rows. Follow events are never replayable; erased rows cannot be replayed | ADR‑0010; `database-design.md` §3.2 | — |
| 8 | Remaining traces after account deletion were incomplete | Identity: tombstoned `accounts` row, anonymized outbox rows, `status_changed`/`deleted` rows, `user_moderation_log` (`administration/model.py`). Core: `deleted_user` marker, `moderation_action` (admin ID, target ID, reason), `content.removed/restored` rows. Notification: anonymized snapshot (`notifier/snapshots`), `content_states` deletion markers, `processed_events` IDs for 30 days. Outside the databases: messages already delivered or parked in `*.dlq`, logs, backups | `database-design.md` §2 and §3.2; ADR‑0010 (already listed broker/log/backup limits) | A retention and redaction policy for DLQs, logs and backups is still open (ADR‑0010) |
| 9 | Diagram 07 showed `processed_event` inserted before the notification | `notifier/inbox/__init__.py` `process_event`: `already_processed` → handler → `mark_processed` → ack, no transaction. Core `core/apps/platform/messaging.py` `process_event`: inbox insert and handler in one `transaction.atomic()`. Tests read: `services/notification/tests/integration/test_consumer.py` (`test_duplicate_delivery_of_the_same_event_creates_one_notification`, `test_crash_between_mongo_writes_does_not_lose_the_notification`) | Diagram 07; `architecture.md` §4.2; `api-design.md` §6.1; `database-design.md` §4 and diagram 05 | — |
| 10 | Feed query described as `activity JOIN follow JOIN user_profile` | `core/apps/feed/selectors.py` `HOME_PAGE`: followees `UNION ALL` viewer → `user_profile` active → `JOIN LATERAL (… LIMIT n+1)`; `EXPLORE_PAGE` with `STRAIGHT_JOIN`; enrichment by `select_related`, `liked_by`, `_current_ratings` | Diagram 07; `architecture.md` §7.1; `database-design.md` §3.4; ADR‑0007 note | The experiments of requirements §11.2 (fan‑out comparison, follow‑count scaling) have not been run |
| 11 | Relay intervals: ADR‑0004 said Identity polls every 1 s | `identity/settings.py` `outbox_poll_interval_seconds = 0.5`; one relay per uvicorn worker (`identity/app.py`, `services/identity/Dockerfile` `--workers 2`). Core: `core/config/env.py` `outbox_sweep_seconds = 5.0`; `platform/tasks.py` 10 batches × 100; `platform/relay.py` one transaction per batch | `architecture.md` §4.2; ADR‑0004 note; diagram 07 | — |
| 12 | Avatar limits: "2 MB on the avatar route" | `gateway/nginx.conf`: `client_max_body_size 3m` on `= /api/v1/account/avatar`, 1 MB elsewhere. `identity/avatars/rules.py` `MAX_BYTES = 2 MiB` → `413 file_too_large`; wrong type → `422 unsupported_media_type` (`common/errors`) | `architecture.md` §4.1; `api-design.md` §4.1 | — |
| 13 | Gateway headers and client IP | `gateway/nginx.conf`: request ID passed through or generated; `X-Real-IP`/`X-Forwarded-For` overwritten; CSP only in `spa-headers.conf`; `location /api/ { return 404; }`. `identity/web.py` `client_ip` reads `X-Real-IP` | `architecture.md` §4.1 | — |
| 14 | Module structure | Identity slices are flat packages (`ls services/identity/src/identity/*`); Core has a `demo` app, `policies.py` in five apps, `profiles` without models; Notification modules are single‑file packages plus `content`; `channels/` empty; layers in `services/*/.importlinter` | `architecture.md` §3.2; diagram 02; `implementation-plan.md` §2 note | — |
| 15 | Frontend start in development was not in the README | `compose.dev.yaml` has no frontend service; `frontend/vite.config.ts` (port 5173, proxy `/api`, `/media` to `MUSICBOX_GATEWAY_URL`) | `README.md` development section; `Makefile` (`up-dev` help text only) | `Makefile` `up-dev` help text corrected (decision A6); commands unchanged |
| 16 | Deployment table and diagram 08: process models and start order | `services/identity/Dockerfile` (`uvicorn --workers 2`), `services/core/Dockerfile` (gunicorn 3), `compose.yaml` `depends_on` for `core-api`, `core-worker`, `core-consumer`, `gateway`; `core-worker` `--concurrency=2`; `core-consumer` enqueues erasure through the Celery broker (`users/erasure.py` `schedule_erasure`) | `architecture.md` §8 table and commands; diagrams 01 and 08 | — |
| 17 | Mailpit and deferred functions in diagrams | `compose.yaml` has no `mailpit`; diagram 08 already marks it planned. No S3 avatar adapter (`identity/avatars/`); favourites deferred (backlog §5) | Diagram 02 (S3, favourites); `architecture.md` §3.1 (email not implemented) | Email channel: decision D2 of `documentation-audit.md`; *decided 2026‑12‑02 (§6): planned target scope* |
| 18 | Diagram copies | Byte comparison of every `<!-- include -->` block with its `.mmd` file | All ten embedded copies re‑copied after the edits | Mermaid rendering not checked (no `mmdc` available) |
| 19 | Server‑side notification versus UI update | `frontend/src/features/notifications/useUnreadCount.ts`: `pollingInterval 60_000`, skipped while hidden, `refetchOnMountOrArgChange: 30` | Diagram 07; `architecture.md` §4.3 and §7.2; `requirements.md` clarification | Proposed two separate measurements, target applied to API availability (decision A4); nothing measured |
| 20 | Stale branch and merge statements | `git log --first-parent main`: `8713d1d`, `4e4ab10`, `b4b2569`, `31440ae`; `git log origin/main -1` = `31440ae` | `architecture.md` status; `backlog.md` §3 update; `backend-handoff.md` status note; `evaluation/acceptance.md` and `evaluation/pass1.md` dated notes | GitHub Actions results for these commits were not checked (no `gh` CLI) |
| 21 | Section references broken by the 2026-12-02 renumbering of `requirements.md` | Old §12.3 and §12.1 are now §11.2 and §11.1 | ADR‑0007, `database-design.md` §3.4, `evaluation/acceptance.md` | — |
| 22 | Event topology named the Core worker as consumer of `core.identity-events` | `compose.yaml` `core-consumer` (`manage.py consume_events`); `core/apps/users/handlers.py` `QUEUE` | `api-design.md` §6.2 | — |
| 23 | Notification readiness fields | `notifier/app.py` `ready`: `mongo`, `redis`, `initialisation`, `consumer`, `version` | `api-design.md` §4.3 | — |
| 24 | `parent_comment_*` fields of `core.comment.created.v1` | No producer sets them (`grep parent_comment_author_id core/`) | `api-design.md` §6.3 | — |
| 25 | ER diagrams omitted stored fields | `identity/kernel/outbox.py` and `core/apps/platform/models.py` have `correlation_id`; `notifier/inbox` stores `type` in `processed_events` | Diagrams 03, 04, 05 | — |
| 26 | `docker compose up` was said to load demo data | `compose.yaml`: `seed-demo` and `seed-demo-content` are in profile `demo`; `Makefile` `seed` runs them | `architecture.md` §8 | — |

---

## 2. Requirement, implementation, verification and question

| Requirement | Actual behaviour | Verification status | Author decision or proposal (2026-12-02) |
|---|---|---|---|
| NFR‑032: block, deletion or role change effective on the next request | Block and deletion write the Redis auth state; role change is deferred. During a Redis outage Core and Notification skip the check for read methods | Library and Identity tests read (rows 2–3); not run in this session | A2 |
| US‑008 AC1 and edge case: other refresh tokens revoked; the other device's next refresh fails | As specified. Other devices' access tokens remain valid until expiry (≤ 15 min) | `test_password.py` read; not run | A1: document as is; immediate revocation proposed |
| US‑009 AC1: tombstone, token revocation and avatar removal in one transaction; content hidden ≤ 2 s and removed ≤ 60 s | Tombstone and revocation are transactional; avatar after commit; content hidden when Core applies the event, erased by Celery task and 15 s sweep | `test_account_deletion.py`, `test_erasure.py` read; latency **not measured** | A3: deviation from the literal wording recorded |
| NFR‑081: projection lag p95 ≤ 2 s | Relays: Identity 0.5 s poll per worker; consumers push‑based | **Not measured** (B‑52 not done) | — |
| NFR‑082: notification visible p95 ≤ 2 s | Server side: Core relay on commit (5 s sweep as fallback), push consumer. UI side: 60 s polling | **Not measured** in either sense | A4: measure API and UI delays separately; 2 s proposed for the API delay |
| ADR‑0005: fail open for public reads only | Fail open for all read methods, including authenticated and admin reads | Code reading; no service test | A2: fail closed for session‑bound requests proposed |

---

## 3. Checks performed

- `git status`, `git log --first-parent main`, `git log origin/main -1`, merge parents of `8713d1d`, `4e4ab10`, `b4b2569`.
- Read the code and test bodies named in §1.
- Byte comparison of all ten embedded diagram copies with their `.mmd` sources, before and after the edits (all identical after re‑copying).
- Relative Markdown link check over `README.md`, `docs/**/*.md` and the other repository READMEs.
- `grep` for section references into `requirements.md` after its renumbering.
- Not done: running any test suite, `make lint`, `make contracts-check`, the stack, or a Mermaid render.

---

## 4. Author decisions (2026-12-02)

Decisions on how to document the findings. None changes the application code; proposed improvements are not accepted requirements or implemented behaviour.

| # | Topic | Decision | Where recorded |
|---|---|---|---|
| A1 | Password change | Document the actual behaviour (other refresh tokens revoked, access tokens valid until expiry). Immediate revocation of other sessions is a **proposed security improvement** | `architecture.md` §5; ADR‑0005; `requirements.md` notes; `api-design.md` §4.1 |
| A2 | Redis fail‑open | Describe the current per‑method behaviour fully, including protected and admin reads. **Preferred future direction:** fail closed for requests that need a valid session, keep public unauthenticated reads available. Code unchanged | `architecture.md` §5; ADR‑0005 |
| A3 | Avatar removal | Record the deviation from the literal US‑009 AC1: the DB transaction does not cover the file system; the file is deleted after the commit and can be orphaned. No claim of atomicity; requirement text unchanged | `requirements.md` notes; `database-design.md` §2 |
| A4 | NFR‑082 | **Proposal for discussion:** measure (a) delay until the notification is available through the API and (b) delay until it is shown in the UI; apply the 2 s target to (a). Not a confirmation of the original meaning or of compliance. The UI polls every 60 s; nothing is measured | `requirements.md` notes; `architecture.md` §4.3, §7.2; `api-design.md` §5 |
| A5 | JWKS | Describe the current behaviour exactly; the 10 s limit counts from the last successful fetch and does not bound a series of failures. Retry limiting after failures is a **proposed resilience improvement** | `architecture.md` §2; ADR‑0004; ADR‑0005 |
| A6 | `Makefile` `up-dev` help | Help text corrected; commands and behaviour unchanged | `Makefile` line 125 |

## 5. Open decisions from `documentation-audit.md` §3 (recommendations only)

These remain the author's decisions. Nothing was changed for them.

| # | Decision | Recommendation |
|---|---|---|
| D1 | ADR status | Keep *Proposed* until the supervisor's or author's acceptance is recorded; then change the status with the date of the acceptance |
| D2 | Email channel | ~~Describe the system as in‑app notifications only and list email (SES/Mailpit) as not implemented, unless there is time to build and test it~~ **Decided by the author (2026‑12‑02, §6):** one email about a new follower is mandatory for the target version; planned, not implemented |
| D3 | Supervisor message | If it was not sent, update the draft (no replies, no genre browsing; *2026‑12‑02:* in‑app notifications plus a planned new‑follower email, and user search and the artist page as planned) before sending; if it was sent, record the date and answer |
| D4 | Product name | Pick one name for the thesis and design documents; the code and Compose names can stay `musicbox` |
| D5 | Replies, user search, role change | Keep replies and role change deferred and report them as limitations. ~~User search: keep deferred~~ **User search decided by the author (2026‑12‑02, §6):** mandatory for the target version; planned, not implemented |

## 6. Target‑scope decision (author, 2026‑12‑02)

The author included three features in the target version as mandatory: email notifications (one scenario: a new follower), user search and the artist page (minimal scope). They are **planned and not implemented**. This reconciliation's code facts (§1–§3, `main` at `31440ae`) are unchanged: none of the three exists there, and no check recorded before this decision covered them.

| Document | Change made |
|---|---|
| `planned-features.md` (new) | Agreed minimal scope, current state, target design, changes, acceptance criteria, tests, open questions (EQ‑1…EQ‑5, SQ‑1, SQ‑2, AQ‑1, AQ‑2), implementation and synchronisation checklists |
| `requirements.md` | Target scope decision note; FR‑016, FR‑022 marked target‑mandatory; new FR‑083 and US‑048; target notes on US‑012 and US‑015; §3.2 email exclusion annotated; A‑09, A‑12, OQ‑09, §12.1 |
| `permission-matrix.md` | Note on C02, C05 and the email (no new row) |
| `api-design.md` | Deferred line annotated; new §7 with proposed contracts, separate from the live §4/§6 |
| `database-design.md` | Line 9 annotated; new §6 with planned data changes |
| `architecture.md` | §3.1, §3.2 Notification note, §6, §8 Mailpit row, R8, §10.2; new §12; diagrams 01, 02, 08, 09 mark planned elements |
| `backlog.md` | B‑17 and B‑31 target‑mandatory (planned), new B‑53, §5 and change log |
| `implementation-plan.md` | `EmailSender` row; new §9 |
| `README.md` | Status line and feature table (current → target) |
| `diploma-alignment.md`, `tech-stack.md`, `backend-handoff.md`, ADR‑0001, ADR‑0008, ADR‑0010 (notes only, no status change), `evaluation/acceptance.md`, `acceptance/manual-checklist.md`, `documentation-audit.md`, `diagrams/README.md` | Dated notes; earlier text kept as history |

Earlier corrected facts are unchanged by this decision: JWKS limits, Redis fail‑open behaviour, token and password‑change behaviour, the outbox and its erasure rules, and account deletion. Proposed improvements (A1, A2, A5) remain proposals.


## 7. Email delivery path changed to Amazon SES (author, 2026‑12‑03)

The author replaced Mailpit with **Amazon SES through its SMTP interface** as the chosen solution for the new‑follower email (US‑048, FR‑083). The demonstration uses the SES sandbox with a verified sender and one dedicated demonstration account as the only allowed recipient; other users' emails are skipped, not redirected, and in‑app notifications are unchanged. Without SES settings the application runs locally with email disabled. This is a documentation and plan change only: the feature is still **planned, not implemented**, SES is not connected, and no code, test, dependency, Compose file, `.env.example` or other runtime configuration was changed. No AWS value was requested or recorded. The code facts of §1–§3 (`main` at `31440ae`) are unchanged.

| Document | Change made |
|---|---|
| `planned-features.md` | §1 rewritten for SES: approved scenario, agreed address source (private event Identity → Notification, EQ‑1 settled), allow‑list check, sandbox rate, acceptance by SES versus delivery to the mailbox, SES reply codes for retries, proposed `NOTIF_SES_*` / `NOTIF_EMAIL_*` variables, credential handling, no Compose change, twelve acceptance criteria, automated tests without SES and a separate manual sandbox check, open questions EQ‑2 and EQ‑5…EQ‑10 (EQ‑3 superseded, EQ‑4 settled); Mailpit design kept as history in §1.9; header, history, §4–§6 updated |
| `requirements.md` | Target‑scope note, FR‑083, US‑048 (AC3 note, new AC6–AC8, edge case), US‑044 AC5 note, NFR‑007 and NFR‑009 notes, A‑09, OQ‑09. No target lowered |
| `architecture.md` | §3.1 Notification row, §3.2 note, §8 Mailpit row struck, totals note, R8, §12; embedded diagrams 01, 02, 08 re‑copied |
| `diagrams/01`, `02`, `08`, `diagrams/README.md` | Mailpit container and port 8025 removed; Amazon SES shown as an external, planned, optional system with a dashed arrow from Notification |
| `api-design.md` §7.3 | Allow‑list suppression rule; SES acceptance versus delivery |
| `database-design.md` §6 | `email_jobs`: `skip_reason`, `provider_message_id` (SES id on acceptance); no credential or address stored |
| `backlog.md` | B‑53 revised; change‑log row |
| `implementation-plan.md` | `EmailSender` row; §9 step 1 and step 4 |
| `README.md` | Target row of the feature table; short "Email through Amazon SES (planned)" paragraph under configuration |
| `tech-stack.md`, `permission-matrix.md`, `diploma-alignment.md`, `documentation-audit.md`, ADR‑0001, ADR‑0008 | Dated notes; earlier text kept as history |

**NFR‑007.** With Mailpit, the target would have needed a twelfth long‑running container and a second published port (8025), which NFR‑007 does not allow. SES is external, so the target stays at 11 containers with only the gateway port, and no exception is needed. With email disabled (default) no cloud service is used; enabling SES is an optional integration under NFR‑009.

**Checks performed for this change.** `grep` for Mailpit, SMTP and the EQ‑ identifiers across `README.md` and `docs/`; byte comparison of all embedded diagram copies with their `.mmd` files (all identical); `.env` confirmed git‑ignored (`.gitignore`). SES facts (endpoint name pattern, ports 587/2587/25 for STARTTLS and 465/2465 for the TLS wrapper, TLS required, SMTP credentials distinct from AWS access keys and specific to a region, sandbox limits of verified recipients, 200 messages per 24 hours and 1 per second, `250 Ok <message id>` on acceptance, 4xx retryable) were taken from the AWS SES Developer Guide on 2026‑12‑03. Not done: Mermaid rendering, running any test, contacting SES.

**Still open.** EQ‑2 (opt‑out before any production use), EQ‑5 (email delay target), EQ‑6 (region), EQ‑7 (bounce and complaint handling), EQ‑8 (how NFR‑003 applies to the SES delivery check), EQ‑9 (how the demonstration account is created), EQ‑10 (evidence format). `AGENTS.md` and `CLAUDE.md` still say "no cloud infrastructure"; they were not changed.

## 8. Follow‑up on the thesis review list (2026‑12‑03)

The thesis review listed eight documentation discrepancies. Each was checked against the code or the source before changing anything; the thesis folder was only read. No code, test, configuration, Compose file or `.env.example` was changed.

| # | Discrepancy | Check | Result |
|---|---|---|---|
| 1 | `AGENTS.md`, `CLAUDE.md`: "no cloud infrastructure", no mention of the email channel | Text read | **Fixed:** the base app is local with no cloud service; the SES email is a planned, optional external dependency, off by default |
| 2 | `acceptance/manual-checklist.md`: limitations note needs future steps | Note already said steps come after implementation | **Clarified:** the future steps are named (search, artist page, SES sandbox demonstration with accepted and delivered recorded separately); no step added, nothing claimed as run |
| 3 | `planned-features.md` §1.6: no test for the resend window | §1.3 describes the window, §1.6 had no test | **Fixed as a plan:** planned scenario "accepted by SES, stopped before `sent`, restart" in §1.6, `backlog.md` B‑53 and `implementation‑plan.md` §9; it asserts a possible second send, not exactly‑once. Not written, not run |
| 4 | `planned-features.md` §3.3: cards "like `/explore`" | `frontend/src/app/routes.tsx`: `/explore` is `ExplorePage` (activity feed); `/` is `DiscoverPage` using `AlbumGrid`/`AlbumCard`; `shared/ui/AlbumCard.tsx` requires `artist_credit`; `Album.artist_credit` exists | **Fixed:** compared with Discover; `artist_credit` added to the proposed `albums[]` of `GET /artists/{id}` (`planned-features.md` §3.3, `api-design.md` §7) |
| 5 | `album_stats` instead of `album_rating_stats` | `catalog/migrations/0001_initial.py` `db_table: "album_rating_stats"` | **Fixed** in `database-design.md` §6 (the only place naming the table). `album_stats` in `api-design.md` (rating response field) is a JSON field name, not the table, and was left |
| 6 | ADR‑0004/0005: JWKS fetched at start‑up in the main text | §1 row 1 of this document | **Fixed:** struck and corrected in ADR‑0004 decision 2 and ADR‑0005 Consequences |
| 7 | FR‑016/FR‑022 shown as Should while target‑mandatory; US‑012 AC1 "up to 20" vs `size` ≤ 50 | `requirements.md` rows; proposal in `planned-features.md` §2.3 and `api-design.md` §7 | **Fixed:** FR‑016, FR‑022, US‑012, US‑015 marked mandatory for the target version (Should kept struck as history); the proposed user‑search `size` limited to 1–20 to match the requirement. The FR/US totals keep their dated update notes |
| 8 | SES facts without exact sources | Pages re‑read 2026‑12‑03 | **Fixed:** exact AWS URLs listed in `planned-features.md` §1.4. Newly confirmed: `ses:SendRawEmail` policy and the endpoint name pattern; SMTP endpoints are missing in some regions (added to EQ‑6). AWS labels `250` "successful delivery"; the documents keep treating it as acceptance only |

Still open after this pass: the author decisions EQ‑2, EQ‑5…EQ‑10, SQ‑1, SQ‑2, AQ‑1, AQ‑2; nothing of the three features is implemented.

## 9. Author decisions on the open questions (2026‑12‑08)

| # | Decision | Code at the time (working tree, implemented 2026‑12‑04) |
|---|---|---|
| EQ‑2 | Opt‑out from the new‑follower email is **required** | Missing. Added as `planned-features.md` §1.10, US‑048 AC9, backlog B‑54; planned, not implemented. *2026‑12‑09:* implemented and tested |
| EQ‑5 | No delay target; what matters is evidence of delivery | Nothing to change |
| EQ‑6 | No region chosen until SES is configured | Nothing to change; no region in any document |
| EQ‑7 | Bounces, complaints and delivery notifications not handled; reported as a limitation | Matches |
| EQ‑8 | Offline run covers email disabled and in‑app notifications; SES checked by a separate online demonstration | Matches; requirement text unchanged |
| EQ‑9 | Demonstration account registered by hand through the UI | Matches; no seed variable |
| EQ‑10 | Evidence: screenshot of the received message with the address hidden plus an anonymised send record; SES message id only if the SMTP reply provides one | `provider_message_id` is already optional in the code; acceptance criteria and checklist §12 no longer require it |
| SQ‑1 | Prefix of username or display name only, no substring search | Matches |
| SQ‑2 | Blocked users visible only to Admins; deleted users to nobody | Matches |
| AQ‑1 | Only local Albums/EPs; no full discography load; US‑015 AC2 reported as a deliberate limitation, not as met | Matches |
| AQ‑2 | Genres not shown; no new model | Matches |

Thesis wording decisions of the same day (reason for SES: to demonstrate real external delivery while the local application does not depend on SES; no mention that SES matches the original topic description; the incomplete discography as a deliberate limitation) concern the thesis text, which was not changed here.
