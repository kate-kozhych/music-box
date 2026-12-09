# Planned target-scope features: email on new follower, user search, artist page

| Item | Value |
|---|---|
| Date | 2026-12-02; email delivery path revised 2026-12-03 (Amazon SES SMTP instead of Mailpit, §1) |
| Decision | The author included three features in the **target version** as mandatory: (1) email notifications, (2) user search, (3) artist page |
| Code state described as "current" | `main` at `31440ae` |
| Status of all three features | *2026‑12‑09:* email opt‑out (§1.10) implemented. *2026‑12‑04:* **implemented** (see §0). The email channel is off by default and was tested only with a fake sender and a local SMTP stub; the real SES sandbox demonstration has not been run. *Until 2026‑12‑03:* planned, not implemented |
| Related | `requirements.md` (FR‑016, FR‑022, FR‑083, US‑012, US‑015, US‑048), `api-design.md` §7, `database-design.md` §6, `architecture.md` §12, `backlog.md` (B‑17, B‑31, B‑53), `implementation-plan.md` §9, `documentation-reconciliation.md` §6 |

**How to read this document (2026‑12‑04).** §0 gives the implementation status and the differences between this design and the code. Sections 1–3 keep the original design text; where it says "proposed", "planned" or "does not exist now", it describes the state before 2026‑12‑04 unless §0 says otherwise.

**Original note.** Each feature has three separate parts: what exists **now** (checked in the code at `31440ae`), the **target** the author approved, and the **changes** needed to get there. Every API, event, field, collection, setting and screen named under "target" or "changes" is a proposal. None of it is part of the live contracts in `contracts/openapi/*.json` or `contracts/events/`, and none of it has been built, tested or measured.

**History.** During Phase 3 (backlog v0.2, 2026‑10‑18) user search (B‑31, US‑012) and the artist page (B‑17, US‑015) were deferred, and the email channel was a *Could* (Mailpit only). On 2026‑12‑02 the reconciliation listed email as an open author decision (D2) and recommended keeping user search deferred (D5). The same day the author decided to include all three features in the target version, with Mailpit as the demo mail server. On 2026‑12‑03 the author replaced Mailpit with Amazon SES through SMTP, demonstrated in the SES sandbox to one allowed address (§1; the Mailpit design is kept in §1.9). The earlier deferral is kept in the documents as history; checks recorded before this decision (`evaluation/pass1.md`, `evaluation/acceptance.md`, `acceptance/manual-checklist.md`) were run without these features, because they did not exist.

**Scope limit.** This is the minimal agreed scope. It does not include newsletters or digests, email for any event other than a new follower, recommendations, following artists, artist genres, user search by email or bio, or any other extension.

---

## 0. Implementation status (2026‑12‑04)

Implemented in the working tree on top of `31440ae` (uncommitted). Test runs, environment and revision: `evaluation/target-scope-2026-12-04.md`.

**Implemented and tested**

- User search (§2): `GET /api/v1/users`, display‑name index (Core migration `users/0004`), People tab on `/search` (`?type=users`), Blocked label for Admins. Core API tests (`test_user_search.py`), frontend tests, browser journey (search → profile, axe, 360 px).
- Artist page (§3, minimal scope): `GET /api/v1/artists/{id}`, `/artists/:artistId`, linked names in album credits. Core API tests (`test_artists.py`, including the offline network guard and live mode without outbound calls), frontend tests, browser journey (album → artist → album, axe, 360 px, unknown artist).
- Top‑rated ranking (§3A): `GET /api/v1/discover/albums?sort=top_rated`, Popular / Top rated choices on Discover with URL state. Core tests for precedence, unrounded comparison, ties, pagination, exclusion of unrated albums, unchanged `popular`, edits, deletions and blocking; frontend tests; browser journey (switch, back/forward, axe, 360 px).
- New‑follower email (§1), automated part: event `identity.contact.email_set.v1` and its schema; Identity outbox row in the registration transaction, anonymisation on deletion and Alembic revision 0003 for earlier deletions, backfill CLI `publish-email-contacts`; Notification binding, `email_contacts`, `email_jobs`, job creation tied to the FOLLOW notification, sender task with atomic claim, lease, retries, minimum interval, allow‑list and skip rules, SES SMTP adapter, settings with fail‑fast validation, Compose pass‑through and `.env.example` keys (disabled, empty), README section. Tests with a fake sender and a loopback SMTP stub (STARTTLS and TLS with a self‑signed certificate): disabled mode, allow‑list, skip rules, retries and backoff, permanent failures, lease takeover, the crash window of §1.6 (sender called twice, job `sent` once, notification unchanged), contact versions and tombstones, deletion, topology, logs without addresses, readiness independent of SES.

**Implemented, awaiting the real SES demonstration**

- US‑048 AC6 / §1.5 criteria 2–4 and 7 against the real SES sandbox: accepted by SES, seen in the mailbox, a non‑allowed recipient, a wrong SMTP password. Steps: README "Email through Amazon SES (optional)" and `acceptance/manual-checklist.md` §12. **Not run; no result exists.**

**Not implemented (unchanged decisions or open questions)**

- Live‑mode discography browse with stubs (§3.4, US‑015 AC2, AQ‑1) and artist genres (AQ‑2).
- SES bounce, complaint and delivery notifications (EQ‑7, *decided 2026‑12‑08: not built, reported as a limitation*); an email change feature (so `contact_version` is always 1).
- ~~Per‑user email opt‑out (EQ‑2): required by the author's decision of 2026‑12‑08, not implemented yet~~ *2026‑12‑09:* **implemented and tested** (§1.10, B‑54).
- ~~Open author decisions EQ‑2, EQ‑5…EQ‑10, SQ‑1, SQ‑2, AQ‑1, AQ‑2 remain open; the implementation follows the recommended options.~~ *2026‑12‑08:* all decided (§1.8, §2.7, §3.8). The code of 2026‑12‑04 already matches every decision except EQ‑2 (opt‑out missing) and EQ‑6 (region deliberately left unset until SES is configured).
- Thesis text: not changed (out of scope of this work).

**Differences between the design and the code (recorded 2026‑12‑04)**

| Topic | Design said | Code does | Why |
|---|---|---|---|
| `join_phrase` on album `artists[]` | Additive change needed (§3.3, §3.5) | Already existed at `31440ae`; reused | Code checked first |
| SMTP client | `aiosmtplib`, possibly `aiosmtpd` for tests (§1.6, §1.7) | Standard library `smtplib` in a worker thread; hand‑written loopback stub with a self‑signed certificate (`cryptography`, already a dependency) | No new dependency |
| Compose | "None" (§1.7) | Only environment pass‑through of the `NOTIF_*` email variables (defaults off and empty); no service, network, volume or port | Settings must reach the container |
| Contacts while disabled | Not specified | Contact events are stored also while the channel is off | Enabling later needs no backfill |
| Backfill scope | "existing active accounts" (§1.7) | Every non‑deleted account, blocked included | Blocked recipients are skipped at send time anyway; unblocking needs no second backfill |
| Job fields | `last_error_code` (`database-design.md` §6 proposal) | `error_code`, plus `notification_key`, `source_event_id`, `lease_token`, `updated_at` | Lease ownership and the notification check |
| Actor without a profile snapshot yet | Not specified | Job is retried (`actor_profile_pending`) instead of skipped | Registration event may arrive after the follow |
| Attempt limit with crashes | Not specified | A claim past 5 attempts fails the job with `attempts_exhausted` without sending | Bounds repeated resends after crashes |
| Minimum interval | Per sender | Per Notification process (each uvicorn worker paces itself) | One worker by default |
| Debug logging | Not specified | Application logs never carry addresses; the MongoDB driver's own DEBUG logs would show documents, so the service must not run with `NOTIF_LOG_LEVEL=DEBUG` during the SES demonstration | Driver behaviour |
| Artist album order | Oldest first, unknown dates last, then title | Same, then album id | Deterministic tie‑break |
| Top‑rated ranking | Not in this document before 2026‑12‑04 | §3A | Thesis promises a rating ranking |

---

## 1. Email notification about a new follower

*Revised 2026‑12‑03 (author's decision):* the delivery path changed from Mailpit to **Amazon SES through its SMTP interface**. The Mailpit design of 2026‑12‑02 is kept as history in §1.9. *2026‑12‑04:* implemented and tested without SES (§0); no SES account, identity or credentials are referenced by the repository, and nothing has been sent through SES or measured. *Until then:* everything in this section was planned, not implemented.

### 1.1 What is approved

- One scenario only: when user B starts following user A, A receives an email that B followed them.
- The in‑app FOLLOW notification stays exactly as it is. Email is an additional channel.
- Sending is asynchronous, from the Notification Service: neither the follow request nor the event consumer waits for SMTP.
- Mail is sent through the **Amazon SES SMTP interface**. The demonstration uses the **SES sandbox**.
- The sender address and the recipient address are both verified identities in the chosen AWS region.
- The recipient is **one dedicated demonstration account** of the application whose account email is that verified address.
- Sending is limited to an **explicitly allowed address**. Emails for all other users are **not redirected** to it: sending is skipped for them, and their in‑app notifications keep working.
- Mailpit is no longer part of the chosen solution. No additional local container and no published port are needed for email.
- Without SES configured, the application starts locally as before: email is disabled and in‑app notifications work.
- Sending real messages needs internet access and AWS credentials (SES SMTP credentials).

### 1.2 What did not exist before 2026‑12‑04

- `services/notification/src/notifier/channels/` is an empty package. There is no SMTP client, sender loop, email template or email setting (`notifier/settings.py`).
- Notification never sees email addresses: `UserRegisteredV1` carries `user_id`, `username`, `display_name`, `avatar_url` and `profile_version` only (`musicbox_common/events`). `user_snapshots` stores no email.
- Public Core profiles do not expose email (DR‑02, DR‑55, P03). Email is stored only in Identity `accounts.email` (citext, unique while not deleted; tombstoned to `<id>@deleted.invalid` on deletion).
- `compose.yaml` has no email‑related service; `.env.example` has no SMTP or SES settings. No AWS SDK or SMTP client is a dependency.

### 1.3 Target design

**Where the recipient's email comes from (agreed).** Identity publishes a private event `identity.contact.email_set.v1` with `{user_id, email, contact_version}` through its existing outbox, in the same transaction as registration. The routing key uses a new prefix `identity.contact.*`, which only Notification binds. Core binds `identity.user.#` and therefore never receives the address, and no public profile or Core API exposes it. Notification keeps the address in a new collection `email_contacts`. This keeps the ADR‑0004 rule that services communicate only through events. *(Alternative B, an internal lookup in Identity at send time, is not chosen; EQ‑1 is settled.)*

**Flow.**

1. Core writes `core.follow.created.v1` as today (unchanged: once per newly created follow row, so again after an unfollow and re‑follow).
2. Notification's FOLLOW handler upserts the in‑app notification as today. If the email channel is enabled and the notification was inserted by this event (newly inserted, or its stored `source_event_id` equals this event's id, which covers a redelivery after a crash), the handler upserts an email job with `$setOnInsert`, keyed by `FOLLOW|{recipient_id}|{actor_id}`. The job stores ids only, never the address.
3. A sender task inside the Notification process (an asyncio task in the FastAPI lifespan, like the consumers) claims due jobs with an atomic `find_one_and_update` that sets `status=sending` and a lease.
4. Before sending, it re‑checks: recipient snapshot is `active`, an `email_contacts` entry exists, **the recipient address is on the allow‑list** (`NOTIF_EMAIL_ALLOWED_RECIPIENTS`, compared case‑insensitively), the actor snapshot is `active` (not blocked or deleted), and the in‑app notification still exists. If any check fails, the job becomes `skipped` with a reason code (for example `recipient_not_allowed`) and no SMTP connection is opened. A skipped job is never re‑addressed to another recipient.
5. It renders a plain‑text message (subject `"{display_name} (@{username}) started following you"`, body with a link to `{NOTIF_PUBLIC_BASE_URL}/u/{username}`), sends it from `NOTIF_EMAIL_FROM` to the allowed address through the SES SMTP endpoint with TLS and a timeout, and marks the job `sent`, storing the message id from the `250` reply only if the reply contains one.
6. The sender sends one message at a time and waits at least `NOTIF_EMAIL_MIN_INTERVAL_SECONDS` between messages, which respects the sandbox rate of 1 message per second.

**Accepted is not delivered.** A job marked `sent` means only that the SES SMTP endpoint **accepted** the message (`250 Ok <message id>`). It does not mean the message reached the mailbox: SES can still bounce it, the receiving provider can file it as spam, or delivery can be delayed. The target scope does not include SES bounce, complaint or delivery notifications (EQ‑7, decided 2026‑12‑08: a limitation), so the application itself has no record of delivery. Delivery to the mailbox is checked only by the manual demonstration in §1.5, by looking into the test mailbox.

**Retries and errors.** Connection errors, timeouts and SMTP 4xx replies (for example `421`, `451`, `454 Throttling failure` for the sending rate or the daily quota) are transient: the job returns to `pending` with backoff (proposed 1, 5, 15 and 60 minutes) up to 5 attempts, then `failed`. SMTP 5xx replies (for example `530`/`535` authentication, `553` address, `554 Message rejected: Email address is not verified`, `554 Access denied`) are permanent and mark the job `failed` at once with an error code. Logs carry the job id, the attempt, an error class and the SMTP reply code, never the address, the message body or the credentials (NFR‑041). A failed email never affects the follow request, the in‑app notification or the consumer's ack.

**Duplicate protection and its limits.**

- *Event redelivery:* the job key is unique, so a redelivered `core.follow.created` (including the non‑atomic `processed_events` window, `architecture.md` §4.2) cannot create a second job.
- *Unfollow and re‑follow:* Core emits a new `core.follow.created` event, but the in‑app notification for the pair already exists with another `source_event_id`, so no job is created and no second email is sent, also after the first job has expired. `core.follow.created` is never replayable (`platform/replay.py` `REPLAYABLE`).
- *Several sender tasks* (one per uvicorn worker): the atomic claim with a lease lets only one task own a job at a time.
- *Remaining window:* if SES accepts the message and the process stops before the job is marked `sent`, the lease expires and the message is sent again. Delivery is therefore **at least once per job, within the attempt limit**. Exactly‑once delivery through SMTP is **not** promised, and the design does not rely on a custom `Message-ID` to suppress a resend.

**Storage and deletion of addresses.**

- `email_contacts` keeps `{_id: user_id, email, contact_version, updated_at}`. An event with an older or equal `contact_version` is ignored. A contact event for a user whose snapshot is a deletion tombstone is ignored.
- On `identity.user.deleted.v1` (already consumed), Notification deletes the contact and every `pending` or `sending` job where the user is recipient or actor.
- Identity's deletion transaction must also anonymise the email in `identity.contact.email_set` outbox rows, as ADR‑0010 already does for registration and profile rows.
- Copies that cannot be retracted remain as stated in ADR‑0010: messages already in RabbitMQ (including a dead‑letter queue), logs and backups. Messages already accepted by SES and stored in the recipient's mailbox are outside the system.
- Finished jobs (`sent`, `skipped`, `failed`) expire through a TTL index (proposed 30 days, as `processed_events`).

### 1.4 Configuration (proposed variable names)

All are Notification settings with the existing prefix `NOTIF_`. *2026‑12‑04:* all exist in `notifier/settings.py`, `.env.example` and `compose.yaml` as listed; `NOTIF_EMAIL_JOB_TTL_DAYS` (default 30) was added for the job TTL.

| Variable | Meaning | Proposed default in code and `.env.example` |
|---|---|---|
| `NOTIF_EMAIL_ENABLED` | Turns the email channel on | `false` |
| `NOTIF_SES_REGION` | AWS region in which the sender and recipient identities are verified and the SMTP credentials were created (for example `eu-central-1`) | empty |
| `NOTIF_SES_SMTP_HOST` | SES SMTP endpoint of that region, `email-smtp.<region>.amazonaws.com`; derived from the region when empty | empty |
| `NOTIF_SES_SMTP_PORT` | `587` (STARTTLS; SES also offers 25 and 2587) or `465` (TLS wrapper; also 2465) | `587` |
| `NOTIF_SES_SMTP_TLS_MODE` | `starttls` or `tls`, matching the port. There is no plain‑text mode: SES requires TLS. Server certificates are always verified | `starttls` |
| `NOTIF_SES_SMTP_USERNAME` | SES SMTP user name (secret) | empty |
| `NOTIF_SES_SMTP_PASSWORD` | SES SMTP password (secret) | empty |
| `NOTIF_SES_SMTP_TIMEOUT_SECONDS` | Connect and command timeout | `10` |
| `NOTIF_EMAIL_FROM` | Sender address; must be a verified SES identity in the region | empty |
| `NOTIF_EMAIL_ALLOWED_RECIPIENTS` | Comma‑separated allow‑list. For the demonstration it holds exactly one address: the verified email of the dedicated demonstration account | empty |
| `NOTIF_EMAIL_MIN_INTERVAL_SECONDS` | Minimum pause between two messages (sandbox rate) | `1` |
| `NOTIF_PUBLIC_BASE_URL` | Base of the profile link in the message | `http://localhost:8080` |

Rules:

- With `NOTIF_EMAIL_ENABLED=false` nothing else is read or required, no job is created and no SMTP connection is attempted. The default stack therefore starts without any AWS value, and default settings contain no cloud endpoint (NFR‑009).
- With `NOTIF_EMAIL_ENABLED=true`, a missing region, user name, password, sender, allow‑list or base URL fails start‑up with the name of the missing variable (NFR‑036). An empty allow‑list is a start‑up error: the target scope has no "send to everyone" mode.
- SES SMTP credentials are **not** the same as AWS access keys and are **specific to one region**. They are generated for the SES SMTP interface (for an IAM user whose only permission is the one SES SMTP sending needs, `ses:SendRawEmail`). Temporary AWS credentials cannot be used for SMTP.
- The `notification` container is already on the non‑internal `edge` network, so it can reach the SES endpoint. The email channel does not change `/health/ready`: SES being unreachable must not make the service unready.

**Keeping the credentials out of the repository and the logs.**

- Real values are written only into the git‑ignored root `.env` on the machine that runs the demonstration (or exported in the shell that starts Compose). `.env.example` contains the variable names with empty values and comments, never a real user name, password, sender or recipient address.
- The settings model types the password (and the user name) as secret values, so they never appear in `repr`, validation errors or start‑up logs. The SMTP client's protocol debug output stays off, because it would print the `AUTH` exchange and the addresses.
- No credential, sender or recipient address is written into documentation, test fixtures, screenshots, evaluation records or the thesis. Placeholders such as `demo-recipient@example.com` are used instead.
- If a credential leaks, it is revoked in AWS (delete the IAM access key behind it) and new SMTP credentials are generated; nothing in the repository has to change.
- This documentation does not ask for and does not record any real AWS value.

**Sources for the SES facts (read 2026‑12‑03).** Ports, TLS requirement, SMTP credentials distinct from access keys and specific to a region, no temporary credentials, the `ses:SendRawEmail` policy for the SMTP user: <https://docs.aws.amazon.com/ses/latest/dg/smtp-credentials.html>. Endpoint names per region (`email-smtp.<region>.amazonaws.com`) and regions without an SMTP endpoint: <https://docs.aws.amazon.com/general/latest/gr/ses.html>. Sandbox quotas of 200 messages per 24 hours and 1 per second: <https://docs.aws.amazon.com/ses/latest/dg/quotas.html>. Recipients must be verified in the sandbox (except the mailbox simulator): <https://docs.aws.amazon.com/ses/latest/dg/verify-addresses-and-domains.html>. SMTP reply codes (`250 Ok <MessageID>`, `421`, `451`, `454`, `530`, `535`, `553`, `554`) and the rule to retry 4xx and revise the request on 5xx: <https://docs.aws.amazon.com/ses/latest/dg/troubleshoot-smtp.html>. The AWS page labels `250` "successful delivery"; this design treats it as acceptance by SES only, because it does not show that the message reached the mailbox.

**Deployment.** No new Compose service, volume, network or published port. SES is an external service reached over the internet only when the channel is enabled. Compared with the 2026‑12‑02 plan, the default profile stays at 11 long‑running containers with only the gateway port published, so NFR‑007 needs no exception for email.

**Demonstration setup (outside the repository, done by the author in the AWS console).** Choose the region; verify the sender identity and the recipient address there (the SES sandbox only sends to verified addresses or the SES mailbox simulator, at most 200 messages per 24 hours and 1 message per second); create SES SMTP credentials for that region; register the dedicated demonstration account in the application with the verified recipient address; put the values into the local `.env`. The demonstration account is registered by hand through the UI with the verified address (EQ‑9, decided 2026‑12‑08); no seed variable.

### 1.5 Acceptance criteria

1. *Given* the email channel is enabled and B follows A for the first time, *then* A gets the in‑app FOLLOW notification as before, with no change in behaviour or timing of the follow request.
2. *Given* the channel is enabled with SES sandbox settings and A is the allowed demonstration recipient, *when* B follows A, *then* a message naming B and linking to B's profile is sent from `NOTIF_EMAIL_FROM` to A's account email through the SES SMTP endpoint, and the job is `sent` (**accepted by SES**). *2026‑12‑08:* a SES message id is recorded only if the SMTP reply provides one (`provider_message_id` may be empty); the criterion does not depend on it.
3. *Given* criterion 2, *then* the message actually appears in the test mailbox of the demonstration account (**delivered to the mailbox**). This is checked by hand; a `sent` job alone does not satisfy it.
4. *Given* B follows a user C whose address is not on the allow‑list, *then* C gets the in‑app notification, no SMTP connection is opened for C, the job is `skipped` with `recipient_not_allowed`, and no message is sent to C's address or redirected to the allowed address.
5. *Given* B unfollows and follows A again, *then* no second email is created.
6. *Given* the same `core.follow.created` event is delivered twice, *then* one email job exists.
7. *Given* SES is unreachable, rejects the credentials or rejects the message, *then* the follow request and the in‑app notification are unaffected; transient errors are retried with backoff up to the limit and then `failed`, permanent errors are `failed` at once; neither the address nor any credential appears in logs.
8. *Given* A is blocked or deleted, or B is blocked or deleted before sending, *then* no email is sent and the job is `skipped`.
9. *Given* A deletes their account, *then* `email_contacts` no longer has A's address, A's pending jobs are gone, and Identity's contact outbox rows for A are anonymised.
10. *Given* no SES settings and `NOTIF_EMAIL_ENABLED=false` (code and `.env.example` default), *then* `cp .env.example .env` and the usual start work as before, all services become healthy, in‑app notifications work, no job is created and no outbound SMTP connection is attempted.
11. Core never receives an email address (no binding for `identity.contact.#`).
12. Public API responses are unchanged; no endpoint exposes another user's email (DR‑55, P03).

### 1.6 Required tests and checks

Automated (no SES, no internet, no real credentials):

- Event contract test for `ContactEmailSetV1` and the regenerated schema.
- Identity: registration writes the contact outbox row in the same transaction; deletion anonymises it; the backfill command is idempotent.
- Notification, with a fake `EmailSender`: job creation only for a new FOLLOW pair; redelivery creates no second job; allow‑list skip without a send call; skip rules for blocked or deleted recipient and actor; retry and backoff on transient errors (`421`, `451`, `454`, timeouts); permanent failure on `5xx`; lease expiry hands the job to another task; minimum interval between sends; deletion removes contact and jobs; no address, password or user name in captured logs; settings fail fast when enabled and incomplete; with the channel disabled, no job and no sender call.
- SMTP adapter: reply‑code mapping and TLS mode selection, tested against an in‑process SMTP stub on the loopback interface (for example `aiosmtpd`, a possible new test dependency, decided at implementation).
- Topology test: `notif.identity-events` binds `identity.contact.#`; Core's queue does not.
- *Planned scenario (added 2026‑12‑03; not written, not run):* **accepted by SES, process stopped before `sent`, then restart.** With a fake sender that reports acceptance and a forced stop (exception or cancelled task) after the send call and before the job update, the job stays `sending` with its lease; after the lease expires a restarted sender task claims it and calls the sender again. Expected and asserted: the job ends `sent` once, the in‑app notification is unchanged, the attempt counter grows, and the sender was called **twice**. The test documents the known resend risk of §1.3 (the recipient can get two copies); it must not be written to assert exactly‑once delivery, which SMTP cannot guarantee. A related check: a lease that has not expired is not taken over.
- The existing suites and the browser suite run with the channel disabled and need no AWS value.

Manual demonstration (needs internet and the author's SES sandbox; recorded separately, with date, commit and region, without addresses or credentials):

- Criteria 2–4 and 7: follow the demonstration account, read the job status (and the SES message id only if the SMTP reply provided one) from the Notification database, then open the test mailbox and confirm the message is there (screenshot with the address hidden); follow a second, non‑allowed account and confirm `recipient_not_allowed` and no message; repeat with a wrong SMTP password and confirm the in‑app notification still appears.
- Criterion 10: start from a fresh `.env` copied from `.env.example`, with no SES values.

**No result of the manual SES checks exists yet.** *2026‑12‑04:* the automated tests above are written and pass (§0); the crash‑window scenario is `test_crash_after_acceptance_is_resent_after_the_lease_expires`.

### 1.7 Changes needed

| Area | Change |
|---|---|
| `musicbox-common` | `CONTACT_EMAIL_SET = "identity.contact.email_set.v1"` and `ContactEmailSetV1` payload; regenerated `contracts/events/` |
| Identity | Outbox row in the registration transaction; anonymisation of these rows in `delete_account` and in a migration for already deleted accounts; CLI `publish-email-contacts` to backfill existing active accounts (demo seed and D‑1 accounts were created before this event existed) |
| Notification | Binding `identity.contact.#` on `notif.identity-events`; contact handler; job creation in the FOLLOW handler; `channels` package with an `EmailSender` port, an SES SMTP adapter and a fake for tests; sender task with allow‑list check and minimum interval; settings (§1.4); indexes |
| Data | Mongo `email_contacts` and `email_jobs` (`database-design.md` §6) |
| Config and docs | `.env.example` keys with empty values and comments; README section "Email through Amazon SES (optional)" with the demonstration setup and the credential rules |
| Compose | None |
| Dependencies | An async SMTP client for Notification (for example `aiosmtplib`); possibly a local SMTP stub for tests. No AWS SDK is needed for SMTP sending |
| API | None. No public endpoint changes |
| UI | None in the approved scope. A per‑user email preference is open question EQ‑2. *2026‑12‑09:* Settings toggle added (§1.10) |

### 1.8 Open questions

- ~~**EQ‑1** Recipient address: event‑carried copy in Notification (recommended) or an internal lookup in Identity at send time.~~ **Settled 2026‑12‑03:** private event Identity → Notification.
- **EQ‑2** A per‑user opt‑out. **Decided 2026‑12‑08:** **required**: a user must be able to turn off the new‑follower email. Added to the target scope as §1.10 (planned, not implemented). *Before:* not in the minimal scope.
- ~~**EQ‑3** Mailpit UI: default stack on `127.0.0.1:8025`, or only in `compose.dev.yaml`.~~ **Superseded 2026‑12‑03:** no Mailpit.
- ~~**EQ‑4** Whether `.env.example` enables the channel by default for the demo.~~ **Settled 2026‑12‑03:** disabled by default; enabled only in the local `.env` with SES values.
- **EQ‑5** A delay target for the email. **Decided 2026‑12‑08:** **no delay target.** What matters is evidence that the message was delivered, obtained by the manual mailbox check (EQ‑10); NFR‑082 covers in‑app notifications only.
- **EQ‑6** Which AWS region is used for the demonstration. **Decided 2026‑12‑08:** **none chosen yet**, because SES is not configured; it is chosen when the author sets up SES, and the documents name no region until then. The SES SMTP endpoint is not available in every region (AWS General Reference, "SMTP endpoints"), so the choice must be checked against that list.
- **EQ‑7** Whether SES bounce, complaint or delivery notifications are handled. **Decided 2026‑12‑08:** **not handled**; reported as a limitation. Delivery is confirmed only by the manual mailbox check.
- **EQ‑8** How NFR‑003 applies to US‑048. **Decided 2026‑12‑08:** **accepted:** the offline run covers the default configuration (email disabled) and the in‑app part of US‑048; the SES delivery check is a separate online demonstration. The requirement text is not changed.
- **EQ‑9** How the dedicated demonstration account is created. **Decided 2026‑12‑08:** **by hand through the UI** with the verified address; no seed variable, no code change.
- **EQ‑10** Evidence format for the mailbox check. **Decided 2026‑12‑08:** a **screenshot of the received message with the address hidden** plus an **anonymised record of the send** (job status, time, attempt, no address or credential). A SES message id is not promised: it is included only if the SMTP reply provides one.

### 1.10 Email opt‑out (author's decision 2026‑12‑08; implemented 2026‑12‑09)

The author decided that a user must be able to turn off the new‑follower email (EQ‑2). *Implemented 2026‑12‑09 (B‑54)* as designed below: collection `email_preferences` in the Notification Service (`database-design.md` §4), `GET`/`PUT /api/v1/notifications/email-preferences` for the token subject only (`api-design.md` §4.3, permission N04), the skip rule `recipient_opted_out` checked right after the recipient‑status check and before any SMTP connection, deletion with the account, and an "Email" section with the toggle on the Settings page. Tests: Notification `tests/api/test_email_preferences.py` (401 for guests, default on, persistence, re‑enable, owner only for User and Admin, invalid bodies) and the opt‑out tests in `tests/integration/test_email_channel.py` (default, opted out, opting out while a job is queued, re‑enable affects later follows only, one user's choice does not affect another, deletion); frontend `settings.test.tsx` (toggle off and on, failed save). *Original design text (2026‑12‑08):*

- **Rule.** Each user has one setting, "Email me when someone follows me", on by default. When it is off, the sender skips the job with reason `recipient_opted_out` before any SMTP connection; the in‑app notification is unaffected. Turning it off does not retract a message SES has already accepted. A job that was already claimed may still be sent once.
- **Storage (proposed).** A field `follow_email_enabled` (default `true`) in the Notification Service, next to the user's `email_contacts` entry or in a small `email_preferences` collection; deleted together with the contact on account deletion. No change in Identity or Core.
- **API (proposed, Notification, own user only):** `GET /api/v1/notifications/email-preferences` → `200 {follow_email_enabled}`; `PUT` with the same body → `200`. No admin access to another user's setting (DR‑55).
- **UI (proposed).** A toggle on the Settings page, shown also while the channel is disabled in configuration, with a note that email is sent only when the operator has enabled it.
- **Acceptance criteria.** (1) With the setting off, following the user creates the in‑app notification and a `skipped` job with `recipient_opted_out`, and no message is sent. (2) Turning it back on affects only later follows. (3) Only the owner can read or change the setting. (4) Default `true` for existing and new users.
- **Tests (planned 2026‑12‑08; written and passing 2026‑12‑09).** Sender skip rule with a fake sender; API permission tests; frontend toggle test; contract regeneration.

### 1.9 History: Mailpit design (2026‑12‑02, superseded 2026‑12‑03)

The first target design sent the demo mail to **Mailpit**, a local SMTP catcher in a new `mailpit` Compose service (SMTP on 1025 inside the `backend` network, web UI on 8025 published on the loopback address), which stores messages locally and delivers nothing to real mailboxes. External SMTP was to be configurable by generic `NOTIF_SMTP_*` settings, with security `none`, `starttls` or `tls`. That plan added a twelfth long‑running container and a second published port, which NFR‑007 (≤ 11 containers, only the gateway port) did not allow without an exception, and its end‑to‑end check read Mailpit's local API. On 2026‑12‑03 the author replaced it with Amazon SES SMTP as described above. The event‑based address source, the job queue, the retry rules and the duplicate protection are unchanged from that plan.

---

## 2. User search

### 2.1 What is approved

- Search users by **username** and **display name**, with pagination, each result linking to the existing profile page `/u/{username}`.
- Results show no email or other private data.
- The same visibility rules as profiles for blocked and deleted accounts.

### 2.2 What did not exist before 2026‑12‑04

- No endpoint: Core routes `users/<username>`, its followers/following/content lists and `follow` only. `GET /users` with a query is not routed.
- No screen: `/search` (`frontend/src/features/catalog/SearchPage.tsx`) searches albums only.
- Core's `user_profile` projection already has `username` (unique, lower case), `display_name` and `status` (`active` | `blocked` | `deleted`), and `users/selectors.py` `visible_profile` already hides deleted profiles from everyone and blocked profiles from non‑Admins. There is no index on `display_name`.

### 2.3 Target design

**API (Core, proposed):** `GET /api/v1/users?q={query}&page={n}&size={m}`, auth optional (Guest, User, Admin).

- `q` is required; after trimming it has 2–50 characters, otherwise `422 validation_error`.
- `page` ≥ 1, default 1; `size` 1–20, default 20. *Correction 2026‑12‑03:* the proposal said `size` 1–50 (the general offset convention, `api-design.md` §2), which conflicts with US‑012 AC1 ("up to 20 users"); the maximum follows the requirement.
- Matching: `username` starts with `q` (case‑insensitive), or `display_name` starts with `q` (MySQL collation `utf8mb4_0900_ai_ci`, case‑ and accent‑insensitive). `%` and `_` are matched literally.
- Order: exact username match first, then other username prefix matches, then display‑name matches, each by `username`.
- Response: `200 {items[{user_id, username, display_name, avatar_url, status}], page, size, total}`, the same envelope as album search, so the existing pagination control works.
- Never searched or returned: email, bio, diary, role. Core has no email.
- `/users/search` is not used as a path, because `search` is a valid username (`^[a-z0-9_]{3,30}$`).

**Visibility (same rule as `visible_profile`, P01, P02, C05):**

| Account status | Guest, User | Admin |
|---|---|---|
| `active` | returned | returned |
| `blocked` | not returned | returned with `status: "blocked"`, shown as "Blocked" |
| `deleted` | not returned | not returned |

Status changes reach the projection asynchronously (NFR‑081), so a just‑blocked user can appear for a short time, exactly as with the profile page.

**UI (proposed).** The `/search` page gets two tabs, "Albums" and "People", kept in the URL (`/search?type=users&q=…&page=…`). A people result row shows avatar, display name and `@username` and links to `/u/{username}`. It has the same loading, empty ("No people found"), error and minimum‑length states and the same pagination control as album search. Admins see a "Blocked" label on blocked users.

### 2.4 Changes needed

| Area | Change |
|---|---|
| Core | `search_users` selector in `users` (or `profiles`), view and serializer, URL `users` |
| Data | Index on `user_profile.display_name` (Django migration); no new table |
| Contracts | `contracts/openapi/core.json` and the generated RTK Query client (`make contracts`) |
| Frontend | Tabs on `SearchPage`, a `UserSearchResults` list, route state |
| Gateway | None: `/api/v1/users` already goes to Core |
| Docs | `api-design.md` §4.2 once built |

### 2.5 Acceptance criteria

1. `q` of 2–50 characters returns paginated users whose username or display name starts with `q`, exact username match first; `q` shorter than 2 or longer than 50 → `422`.
2. Each result links to the existing profile page.
3. No response contains email, bio or any private field; searching for a known email address finds nothing.
4. Deleted users are never returned; blocked users are returned only to Admins and are marked.
5. `%` and `_` are treated literally.
6. The People tab passes the axe check and has no horizontal overflow at 360 px.

### 2.6 Required tests

- Core service tests named after US‑012 and the C05/P02 matrix rows: guest, user and admin visibility; deleted exclusion; ordering; pagination and `total`; wildcard escaping; validation; no private fields in the payload; query count stays constant per page.
- Frontend tests with mocked HTTP: tabs and URL state, result link, empty and error states, Blocked label for Admins.
- Browser suite: guest searches a demo user and opens the profile; axe check on the People tab.
- `make contracts-check` passes with the new operation.

### 2.7 Open questions

- **SQ‑1** Prefix or substring matching. **Decided 2026‑12‑08:** **prefix of username or display name only**, no substring search (as implemented).
- **SQ‑2** Blocked users in search. **Decided 2026‑12‑08:** **visible only to Admins; deleted users visible to nobody** (as implemented, matrix C05).

---

## 3. Artist page

### 3.1 What is approved

- A page showing the artist's name and their Albums and EPs.
- Reached from the album page.
- MusicBrainz data with attribution and a link to the MusicBrainz artist.
- Works in offline mode with the local catalog.
- Live‑mode behaviour that would need extra requests or imports is described separately (§3.4) and is not part of the approved minimum.

### 3.2 What did not exist before 2026‑12‑04

- Core has the data: `Artist` (`mbid`, `name`, `sort_name`, `type`, `country`, `disambiguation`, `fetched_at`, `discography_fetched_at`) and `AlbumArtist` (album, position, artist, `join_phrase`) in `apps/catalog/models.py`. The offline catalog has 278 recorded albums and 110 artists.
- No endpoint: catalog routes are `albums`, `discover/albums`, `albums/mbid/<mbid>` and `albums/<album_id>` only.
- The adapter method `browse_artist_release_groups` exists in `catalog/ports.py`, `musicbrainz.py` and `fixtures.py`, but only the fixture recording command uses it. `discography_fetched_at` is never written. No stub albums exist.
- `GET /albums/{id}` already returns `artists[{id, name}]`, but the album page renders the plain `artist_credit` string with no links. *Correction 2026‑12‑04:* it already returned `join_phrase` as well.

### 3.3 Target design (works the same in offline and live mode)

**API (Core, proposed):** `GET /api/v1/artists/{id}`, auth optional.

- `200 {id, mbid, name, sort_name, type, country, disambiguation, albums[{id, mbid, title, artist_credit, type, release_date, release_date_precision, year, cover_url, average|null, rating_count}], albums_truncated, source{name: "MusicBrainz", url: "https://musicbrainz.org/artist/{mbid}"}, attribution}`.
- `albums` lists stored Albums and EPs credited to the artist, oldest first (unknown dates last, then title), at most 100, with `albums_truncated` set when more exist.
- Unknown id → `404`. A malformed id is handled the same way as on `GET /albums/{id}`.
- The endpoint makes **no** outbound request in either mode. In live mode it shows only albums already imported into the local catalog (through search or opening an album).
- `attribution` uses the same notice as album responses (FR‑023, EXT‑004).

**Album page link.** Each artist in the album's credit becomes a link to `/artists/{id}`. To render the credit text with linked names, the album response gets an additive `join_phrase` field on `artists[]` items (existing fields unchanged).

**UI (proposed).** Route `/artists/:artistId`: heading with the artist name (and disambiguation if any), type and country when known, a grid of album cards like the Discover page (`/`, `DiscoverPage` with `AlbumGrid`/`AlbumCard`, the same cards as album search results; cover or placeholder, title, artist credit, year, type, average rating). *Correction 2026‑12‑03:* this said "like `/explore`", but `/explore` is the global activity feed. `AlbumCard` requires `artist_credit`, so the proposed `albums[]` items now include the album's stored `artist_credit` (`Album.artist_credit`), a note "Albums and EPs in the local catalog" with a "View on MusicBrainz" link, and the attribution footer. Loading, not‑found and error states as on the album page.

### 3.4 Live‑mode discography (separate, not approved as mandatory)

US‑015 AC2 describes browsing MusicBrainz for the artist's release groups and storing stubs. That needs: a background task (not the request path, and no external HTTP inside a database transaction), the global rate limiter and circuit breaker, a TTL on `discography_fetched_at`, stub albums with `fetched_at = null`, every catalog selector (search, discover, feed, ratings) handling stubs, and opening a stub through `albums/mbid/{mbid}`. This is larger than the approved minimum and is open question AQ‑1. If it is not built, US‑015 AC2 is reported as a limitation.

### 3.5 Changes needed

| Area | Change |
|---|---|
| Core | `artist_detail` selector (one query for albums plus stats), view, serializer, URL `artists/<artist_id>`; `join_phrase` on album `artists[]` |
| Data | None: `AlbumArtist.artist_id` already has an index through its foreign key |
| Contracts | `core.json` and the generated client |
| Frontend | `ArtistPage`, route, linked credit on `AlbumPage` |
| Docs | `api-design.md` §4.2 once built |

### 3.6 Acceptance criteria

1. From an album page, each credited artist links to its artist page.
2. The artist page shows the name and the artist's stored Albums and EPs with year, type and average rating.
3. "Metadata: MusicBrainz" attribution and a link to the MusicBrainz artist are visible.
4. With `CATALOG_MODE=offline` and the network disconnected, the page works for every fixture artist and no outbound request is made.
5. Unknown artist → `404` and the not‑found state.
6. Axe check passes; no horizontal overflow at 360 px.

### 3.7 Required tests

- Core service tests named after US‑015 AC1, AC3, AC4 and FR‑023: album list, ordering, truncation flag, `404`, attribution, constant query count, and a network‑guard test showing no outbound call in offline mode.
- Album response contract test for the additive `join_phrase`.
- Frontend tests with mocked HTTP for the page and the linked credit.
- Browser suite: album → artist → album navigation in offline mode; axe check.

### 3.8 Open questions

- **AQ‑1** Live‑mode discography browse. **Decided 2026‑12‑08:** **not built.** The artist page lists only Albums and EPs in the local catalog. The incomplete discography is reported as a **deliberate limitation**; US‑015 AC2 is **not** reported as met.
- **AQ‑2** Artist genres. **Decided 2026‑12‑08:** **not shown**; the page does not display data that does not exist, and no new model is added for genres.

---

## 3A. Top-rated album ranking (decision 2026-12-04)

The thesis promises a ranking of albums by average rating separate from the popularity list. The application documents did not specify it, so this minimal implementation decision was recorded on 2026‑12‑04, before the code was written:

- `GET /discover/albums` gets `sort=top_rated`; `sort=popular` stays the default and its ordering does not change.
- `top_rated` lists only albums with at least one eligible rating (`album_rating_stats.rating_count > 0`); unrated albums are excluded, so `total` counts rated albums only.
- Order: actual average descending (`rating_sum / rating_count`, compared unrounded, never the one‑decimal value shown in the UI), then rating count descending, then album id descending (the same stable tie‑breaker as `popular`).
- It reuses the existing visibility‑aware aggregate `album_rating_stats`: ratings by blocked or deleted users are already removed from it by the existing rebuild rules (DR‑13), and edits and deletions already update it.
- No minimum number of votes, no Bayesian or weighted score, no recommendations.
- Known consequence, stated in the UI hint and the API description: this is a simple average, so an album with one 5‑star rating ranks above an album with many ratings averaging 4.9.
- Discover shows two choices, "Popular" and "Top rated", kept in the URL (`/?sort=top_rated&page=…`); the album cards and page structure are reused.

---

## 4. Order and dependencies

The three features are independent of each other. Proposed order, smallest risk first:

1. **User search (B‑31):** Core and frontend only.
2. **Artist page (B‑17):** Core and frontend only; depends on the existing catalog.
3. **Email on new follower (B‑53):** common library, Identity, Notification, `.env.example` and README (no Compose change). Depends on the open email questions (EQ‑2, EQ‑5…EQ‑10) and, for the manual demonstration only, on the author's SES sandbox setup.

Each ends with regenerated contracts, documentation updates and the synchronisation checklist (§6).

---

## 5. Implementation checklist

- [x] Decisions recorded for EQ‑2, EQ‑5…EQ‑10, SQ‑1, SQ‑2, AQ‑1, AQ‑2 (2026‑12‑08; EQ‑1, EQ‑3, EQ‑4 settled 2026‑12‑03).
- [x] Email opt‑out (EQ‑2, §1.10, B‑54): storage, endpoint, Settings toggle, sender skip rule, tests, contracts (2026‑12‑09).
- [x] User search: selector, endpoint, migration for the `display_name` index, tests, contracts, UI, browser test (2026‑12‑04).
- [x] Artist page: selector, endpoint, `join_phrase` (already present), tests, contracts, UI, linked credit, browser test (2026‑12‑04).
- [ ] Email: event in `musicbox-common` and `contracts/events/`; Identity outbox row, anonymisation, backfill CLI; Notification binding, contacts, jobs, sender port and SES SMTP adapter, sender task with allow‑list and minimum interval, settings, indexes; `.env.example` keys (empty, disabled); README SES section; tests with a fake sender and a local SMTP stub (all done 2026‑12‑04); **open:** manual SES sandbox demonstration recorded (accepted by SES and seen in the mailbox are recorded separately).
- [x] `make lint`, `make test-common`, `make test-docker`, `make test-fe`, `make contracts-check` and the browser suite run with the email channel disabled, with results recorded against a revision (`evaluation/target-scope-2026-12-04.md`; uncommitted working tree on `31440ae`, committed and merged as `7d23c01` on 2026‑12‑08; opt‑out and beat fix re‑run 2026‑12‑09, §5 of that record).

## 6. Synchronisation checklist (after implementation)

- [x] **Code** (2026‑12‑04; differences in §0): every endpoint, field, event, collection and setting in this document either exists as written or the document is corrected.
- [x] **Tests** (2026‑12‑04, `evaluation/target-scope-2026-12-04.md`; the manual SES criteria are not run): each acceptance criterion maps to a named test that was run; record the commit and environment. A test that exists but was not run is not evidence.
- [x] **Contracts:** `contracts/openapi/core.json` and `contracts/events/` regenerated; `make contracts-check` passes.
- [x] **Docs** (2026‑12‑04, application documents; the link check was not re‑run): move the proposed contracts from `api-design.md` §7 into §4 and §6; update `database-design.md`, `architecture.md` (§3.1, §8, diagrams 01, 02, 05 and 08), the README SES section and `.env.example` comments, `backlog.md` statuses, README feature table, `requirements.md` status notes, `permission-matrix.md`; re‑run the diagram sync and the link check.
- [x] **Evaluation** (2026‑12‑04; manual checklist §11–§12 added, not yet walked through): add the new flows to `acceptance/manual-checklist.md` and the evaluation records with dates; do not edit earlier recorded runs.
- [ ] **Thesis** (`diploma-alignment.md` rows 12 and 16 updated 2026‑12‑04; the thesis text is not changed): align `diploma-alignment.md` rows 12 and 16 and the thesis text with what was built; state that email goes through Amazon SES in the sandbox to one allowed address, the difference between acceptance by SES and delivery to the mailbox, and the at‑least‑once email behaviour; list remaining limitations (for example AQ‑1).
