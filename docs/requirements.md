# Musicbox 2.0 — Requirements Specification (MVP)

| Item | Value |
|---|---|
| Document | `docs/requirements.md` |
| Phase | 2 — Product requirements |
| Version / status | 0.2 — **Draft. Every item marked "Proposed decision" (PD‑xx) needs author/supervisor approval.** Updated after Phase 3 (see the change log below) |
| Date | 2026‑10‑16 |
| Companion documents | `docs/permission-matrix.md`, `docs/backlog.md` |
| Sources (priority order) | (1) Phase 2 task constraints; (2) *Project Context* and *Music‑Oriented Social Network*; (3) public MusicBrainz / Cover Art Archive documentation (retrieved 2026‑10‑16) |

**Change log.** v0.1 (2026‑10‑16): Phase 2 baseline. **v0.2 (2026‑10‑18): aligned with the Phase 3 architecture (three microservices, ADR‑0001…0008) and with the submitted thesis description.** Changed: A‑02; NFR‑002, ‑007, ‑023, ‑026, ‑029, ‑030, ‑031, ‑073, ‑079, ‑080; new NFR‑081, NFR‑082; DR‑44, DR‑70; FR‑008/US‑006 and FR‑045/US‑031 raised to Must (thesis commitments); US‑009 AC1, US‑014 AC5, US‑036 AC1, US‑039 AC1; PD‑04, PD‑11, PD‑13 decided. Changed rows are marked *(v0.2)*.

**Implementation note (2026-12-01).** This document remains the original requirements specification and is not rewritten to match the code. Items deferred during Phase 3 are listed in `backlog.md` §5 (for example replies FR‑048/US‑034, user search US‑012, artist pages US‑015, favourites US‑007, role change US‑040 AC3 and content‑owner comment deletion US‑035 AC2). Implementation state and evidence are in `backlog.md` §2, `backend-handoff.md` and `documentation-audit.md`.

**Target scope decision (author, 2026-12-02).** Three features that were deferred or optional are now **mandatory for the target version**: user search (FR‑016, US‑012), the artist page (FR‑022, US‑015, minimal scope) and an email notification about a new follower (FR‑083, US‑048, new; *revised 2026‑12‑03:* sent through the Amazon SES SMTP interface, demonstrated in the SES sandbox to one allowed address, instead of Mailpit). Status: **planned, not yet implemented**; nothing about them was built, tested or measured, and they did not exist during any check recorded before this date. The agreed minimal scope, proposed contracts and open questions are in `planned-features.md`. Statements below that call these features deferred, excluded or optional are kept as history of the Phase 3 plan and are superseded by this decision.

**Implementation status (2026-12-04).** User search (FR‑016, US‑012) and the minimal artist page (FR‑022, US‑015 AC1 without genres, AC3, AC4) are **implemented and tested**. The new‑follower email (FR‑083, US‑048) is **implemented and tested with a fake sender and a local SMTP stub**, disabled by default; the real SES sandbox demonstration (US‑048 AC6: accepted by SES and seen in the mailbox) **has not been run**. Not implemented: US‑015 AC2 (live discography browse, AQ‑1) and artist genres (AQ‑2). A top‑rated album ranking (`GET /discover/albums?sort=top_rated`, decision of 2026‑12‑04, `planned-features.md` §3A) was added alongside. Test runs: `evaluation/target-scope-2026-12-04.md`. *Update 2026‑12‑08:* the author decided the open questions (`planned-features.md` §1.8, §2.7, §3.8). New and **not implemented**: a per‑user email opt‑out (US‑048 AC9, B‑54). US‑015 AC2 stays unmet as a deliberate limitation. *Update 2026‑12‑09:* the opt‑out (US‑048 AC9) is **implemented and tested**. Still not done: the real SES sandbox demonstration (AC6), performance and propagation measurements, and Firefox/WebKit runs.

**Scope of this phase.** This document defines requirements only. It doesn't choose the final architecture or framework (that's Phase 3), and it contains no application code.

**Keywords.** *Must / Should / Could* follow MoSCoW. "Must" items define the MVP acceptance line. "Should" items are planned but can be cut if time runs out (see `docs/backlog.md` §5). "Could" items are optional.

**Identifiers.** `FR‑nnn` functional requirement · `US‑nnn` user story · `NFR‑nnn` non‑functional requirement (our engineering target) · `EXT‑nnn` externally mandated requirement · `DR‑nnn` domain rule · `PD‑nn` proposed decision · `A‑nn` assumption · `OQ‑nn` open question · `B‑nn` backlog item.

---

**Implementation clarifications (2026-11-26):** public popular albums (`GET /discover/albums`, C06) are an approved addition. Replies, favourites, artist pages, user search, role changes and parent-content-owner comment deletion remain deferred per the backlog. *Update (2026-12-02):* user search and artist pages moved into the target scope (see the target scope decision above); *2026‑12‑04:* both implemented. Blocking preserves stored likes but excludes them from visible counters; unblocking rebuilds those counters. Account deletion physically removes owned likes and rebuilds counts. Unblocking an already active account is idempotent `204`. Backend implementation and passing functional tests do not establish the M1 capacity checkpoint or M7 latency/security/evaluation gates. See `backend-handoff.md` and ADR-0010.

## 1. Product Overview

Musicbox 2.0 is a **music‑oriented social network for albums and EPs**. It combines a Letterboxd‑style personal music log (ratings, reviews, listening diary) with a Twitter/X‑style social layer (follows, short posts, likes, comments, a chronological feed and notifications).

It's a **non‑commercial diploma project**. It must run fully on a developer machine and show clear architecture, sound REST API design, relational data modelling, authentication and authorization, integration with an external metadata source (MusicBrainz), a working responsive frontend, automated testing, and a measured evaluation.

The product **is not** a streaming service. It doesn't play audio and it doesn't sync with Spotify or other services.

### 1.1 Product goals

| ID | Goal | Measured by |
|---|---|---|
| G‑1 | A user can document their music taste: rate, review and log albums | US‑019…US‑026 pass their acceptance tests |
| G‑2 | Users discover music through people they follow | US‑010, US‑030 pass; the feed shows the activity types in DR‑30 |
| G‑3 | Full local reproducibility | NFR‑001…NFR‑006 |
| G‑4 | Demonstrable engineering quality for academic evaluation | NFR‑020…NFR‑029, §11 |

---

## 2. Stakeholders and Roles

### 2.1 Stakeholders

| Stakeholder | Interest |
|---|---|
| Author (single developer, thesis candidate) | A feasible scope; a working, testable system |
| Thesis supervisor / examiners | Academic clarity, measurable evaluation |
| End users (demo personas) | Log and share their music taste; interact socially |
| MusicBrainz / MetaBrainz Foundation, Cover Art Archive | The API is used within its rate limits, identification and licence rules (EXT‑001…EXT‑007) |

### 2.2 System roles (exactly three)

| Role | Definition | How it's obtained |
|---|---|---|
| **Guest** | An unauthenticated visitor | Default for any request without a valid access token |
| **User** | An authenticated, non‑blocked account with role `USER` | Self‑registration (US‑001) |
| **Admin** | An authenticated, non‑blocked account with role `ADMIN`. It has every User capability on **its own** resources, plus moderation and user‑management actions | Created by the bootstrap command (US‑040) or promoted by another Admin |

*Owner* isn't a role. It's a relationship between a User or Admin and a resource they created (see `docs/permission-matrix.md` §3).

---

## 3. MVP Scope

### 3.1 The 12 MVP capabilities

| # | Capability | Functional requirements | User stories |
|---|---|---|---|
| C1 | User registration, login and profiles | FR‑001…FR‑012 | US‑001…US‑009 |
| C2 | Following and unfollowing users | FR‑013…FR‑016 | US‑010…US‑012 |
| C3 | Artist and album catalog integration | FR‑017…FR‑023 | US‑013…US‑015 |
| C4 | Album search and detail pages | FR‑024…FR‑028 | US‑016…US‑018 |
| C5 | Album ratings and reviews | FR‑029…FR‑034 | US‑019…US‑022 |
| C6 | Personal listening diary | FR‑035…FR‑038 | US‑023…US‑026 |
| C7 | Music‑related text posts | FR‑039…FR‑041 | US‑027…US‑029 |
| C8 | Unified social feed | FR‑042…FR‑045 | US‑030…US‑031 |
| C9 | Likes and comments | FR‑046…FR‑050 | US‑032…US‑035 |
| C10 | Basic notifications | FR‑051…FR‑054 | US‑036…US‑037 |
| — | Moderation and user management (supports the role model) | FR‑055…FR‑059 | US‑038…US‑040 |
| C11 | Responsive web frontend | FR‑060…FR‑062 | US‑041…US‑043 |
| C12 | Local application deployment | FR‑063…FR‑066 | US‑044…US‑047 |

### 3.2 Out of scope for the MVP

These features are **excluded**. They must not show up in the backlog as MVP work. The extension point only says where a future version could connect, so the MVP doesn't block it. **Nothing here is implemented now.**

| Excluded feature | Why it's excluded | How the architecture leaves room for it |
|---|---|---|
| Music streaming / audio playback | Licensing, cost and infrastructure. It isn't the product's purpose | Albums keep their MusicBrainz IDs, so external links can be added later. *Could*: plain outbound "listen on…" links (FR‑028); no embedded players |
| Spotify synchronisation (scrobbling, library import) | Needs OAuth with a third party, API terms and background sync. Out of thesis scope | The catalog module sits behind a metadata‑provider port. Diary entries have a `source` field (fixed to `manual` in the MVP) |
| Personalised recommendation algorithms | Needs a lot of data to evaluate. The MVP feed is chronological by design | Activity data (ratings, diary, follows) is stored relationally and could feed a recommender later. The feed query is isolated in its own module |
| Real‑time chat / direct messages | Needs WebSockets, presence and moderation. A different product area | Notifications are polled. A push channel could later replace polling without changing the notification model |
| Groups and user‑created communities | Not in the brief. Groups add complexity without clear value | None needed. Follows are user‑to‑user |
| Native mobile apps | One developer; the responsive web covers mobile | A documented REST/OpenAPI contract that other clients could use |
| Commercial monetisation | Non‑commercial thesis. MusicBrainz terms change for commercial use (EXT‑003) | None |
| Production‑scale cloud infrastructure (Kubernetes, autoscaling, CDN, multi‑region) | Not needed for a local thesis demo; heavy operational work | Stateless backend container and 12‑factor configuration. Optional AWS adapters are allowed (NFR‑009), never required |

Also excluded (not in the brief, though common in social networks): reposts/quotes, hashtags, @mentions, image or video posts, private accounts and follow requests, blocking or muting other users, user reports and a report queue, email notifications, track‑level ratings, lists/collections, user‑created catalog entries, **pages**, **groups**, **tags as free‑form labels**, and **scheduled auto‑unblock**. Password reset by email is a *Could* (FR‑012) and isn't part of the MVP acceptance line.

*Target scope note (2026-12-02):* "email notifications" in the list above is superseded for one case only: an email to a user when someone starts following them (FR‑083, US‑048) is mandatory for the target version; *2026‑12‑04:* implemented, disabled by default, real SES demonstration pending. Every other email notification, newsletters and digests stay excluded. In‑app notifications are unchanged.

---

## 4. Domain Glossary

| Term | Definition |
|---|---|
| **Album** | A MusicBrainz *release group* whose primary type is **Album** or **EP**. One Album covers all editions/pressings (PD‑12). Identified internally by a UUID and externally by its unique MBID |
| **Artist** | A MusicBrainz artist credited on an album |
| **Genre** | A genre from the MusicBrainz genre list attached to an album or artist. Read‑only for users |
| **MBID** | MusicBrainz Identifier (UUID) |
| **Rating** | A user's **current** score for an album, 0.5–5.0 in steps of 0.5. At most one per user per album |
| **Review** | A user's written opinion about an album. At most one per user per album. Can exist without a rating |
| **Diary entry** | A record that a user listened to an album on a given date, with an optional rating snapshot and a note. Several per album are allowed |
| **Post** | A short music‑related text by a user, optionally attached to one album |
| **Comment** | A text response to a post or a review. It can be a reply to a top‑level comment (one level deep) |
| **Like** | A user's positive reaction to a post, review or comment. At most one per user per target |
| **Activity / feed item** | A feed‑visible event: a post, review, rating or diary entry (DR‑30) |
| **Notification** | An in‑app message to a user about someone else's interaction with them or their content |
| **Hidden (moderated)** | The state of content an Admin has hidden. Only the author and Admins can see it |
| **Blocked user** | An account an Admin has suspended. It can't authenticate, and its content is hidden from others while it's blocked |

---

## 5. Functional Requirements

Each FR is verified through the acceptance criteria of the user stories in the last column.

### C1 — Accounts and profiles

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑001 | The system shall let a guest register with a unique username, a unique email, a display name and a password that meets the policy in DR‑01…DR‑03 | Must | US‑001 |
| FR‑002 | The system shall let a registered user log in with **username or email** plus password, and issue a short‑lived access token and a rotating refresh token | Must | US‑002 |
| FR‑003 | The system shall let a client exchange a valid refresh token for a new token pair, and invalidate the used refresh token (rotation) | Must | US‑003 |
| FR‑004 | The system shall provide logout, which revokes the current refresh token so it can't be used again | Must | US‑003 |
| FR‑005 | The system shall reject requests from blocked or deleted accounts at request time, even if they present an unexpired token | Must | US‑003, US‑039 |
| FR‑006 | The system shall show a public profile by username: display name, bio, avatar, join date, favourites, counts (ratings, reviews, diary entries, posts, followers, following) and tabs for reviews, diary, posts and ratings | Must | US‑004 |
| FR‑007 | The system shall let a user edit their own display name and bio | Must | US‑005 |
| FR‑008 | The system shall let a user upload, replace and remove an avatar (JPEG/PNG/WebP, ≤ 2 MB) | Must *(v0.2: thesis commitment)* | US‑006 |
| FR‑009 | The system shall let a user choose up to 4 favourite albums and up to 4 favourite artists, in order, for their profile | Should | US‑007 |
| FR‑010 | The system shall let a logged‑in user change their password after confirming the current one. This revokes all their other refresh tokens | Should | US‑008 |
| FR‑011 | The system shall let a user permanently delete their own account and all content they own | Should | US‑009 |
| FR‑012 | The system may offer password reset by email through a local mail catcher | Could | — (deferred, see OQ‑06) |

### C2 — Social graph

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑013 | The system shall let a user follow another user. The operation is idempotent; self‑follow isn't allowed | Must | US‑010 |
| FR‑014 | The system shall let a user unfollow a user they follow. The operation is idempotent | Must | US‑010 |
| FR‑015 | The system shall list a user's followers and the accounts they follow, paginated, and show whether the viewer follows each listed user | Must | US‑011 |
| FR‑016 | The system shall let anyone search users by username or display‑name prefix | ~~Should~~ **Must for the target version** (author, 2026‑12‑02; Phase 2 priority was Should) · *implemented 2026‑12‑04* | US‑012 |

### C3 — Catalog integration

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑017 | The system shall import album metadata (title, primary/secondary type, first release date, artist credit, genres, cover art reference) from MusicBrainz on demand and persist it locally | Must | US‑013 |
| FR‑018 | The system shall import and persist the artists credited on an imported album | Must | US‑013 |
| FR‑019 | The system shall keep at most one local record per MBID for albums, artists and genres | Must | US‑013 |
| FR‑020 | The system shall lazily refresh cached metadata older than a configurable TTL (default 30 days) when the record is viewed, and never through scheduled bulk polling | Should | US‑013 |
| FR‑021 | The system shall support an **offline catalog mode** that uses only local data and bundled fixtures, with no outbound calls | Must | US‑014 |
| FR‑022 | The system shall show an artist page with artist details and their albums/EPs | ~~Should~~ **Must for the target version in minimal scope** (author, 2026‑12‑02; Phase 2 priority was Should) · *implemented 2026‑12‑04 in minimal scope (no live discography browse, no genres)* | US‑015 |
| FR‑023 | The system shall show MusicBrainz attribution and a link to the source entity on album and artist pages | Must | US‑013, US‑017 |

### C4 — Search and album pages

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑024 | The system shall let anyone search albums by title and/or artist name, combining local results with live MusicBrainz results (in live mode) and removing duplicates by MBID | Must | US‑016 |
| FR‑025 | The system shall show an album detail page: metadata, artwork, genres, average rating, rating count, the viewer's own rating/review/diary count, and recent community reviews | Must | US‑017 |
| FR‑026 | The system shall show the rating distribution (10 buckets, 0.5–5.0) on the album page | Should | US‑017 |
| FR‑027 | The system may let users browse locally stored albums by genre | Could | US‑018 |
| FR‑028 | The system may show outbound "listen on" links taken from MusicBrainz URL relationships (no embedding, no sync) | Could | US‑017 |

### C5 — Ratings and reviews

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑029 | The system shall let a user set, change and remove their rating of an album (DR‑10…DR‑13) | Must | US‑019 |
| FR‑030 | The system shall let a user write one review per album, with or without a rating | Must | US‑020 |
| FR‑031 | The system shall let a review's author edit and delete it, and mark edited reviews | Must | US‑021 |
| FR‑032 | The system shall list an album's reviews, paginated, newest first, with an optional "most liked" sort | Must | US‑022 |
| FR‑033 | The system shall show each review with the author's current rating for that album, if one exists | Must | US‑020, US‑022 |
| FR‑034 | The system shall keep album aggregate values (average, count) consistent with stored ratings after every rating change | Must | US‑019 |

### C6 — Listening diary

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑035 | The system shall let a user log a listen (album, date, optional rating, optional note). Several entries per album are allowed | Must | US‑023 |
| FR‑036 | The system shall show a user's diary in reverse chronological order of listening date, grouped by month, paginated | Must | US‑024 |
| FR‑037 | The system shall let the author edit and delete diary entries | Must | US‑025 |
| FR‑038 | The system shall let the author mark a diary entry as private, so only they can see it | Should | US‑026 |

### C7 — Posts

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑039 | The system shall let a user publish a text post (1–500 characters), optionally attached to one album | Must | US‑027 |
| FR‑040 | The system shall let the author edit and delete their post, and mark edited posts | Must | US‑028 |
| FR‑041 | The system shall provide a post detail view and a paginated list of a user's posts | Must | US‑029 |

### C8 — Feed

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑042 | The system shall give each user a home feed combining posts, reviews, rating activity and public diary entries from the accounts they follow and from themselves, newest first | Must | US‑030 |
| FR‑043 | The feed shall use cursor (keyset) pagination: default page size 20, maximum 50 | Must | US‑030 |
| FR‑044 | Feed items shall include the data needed to render them without extra calls: author, album summary, rating, like count, comment count, and whether the viewer has liked the item | Must | US‑030 |
| FR‑045 | The system shall provide a public "explore" feed of recent public activity from all non‑blocked users | Must *(v0.2: "global board" in the thesis description)* | US‑031 |

### C9 — Likes and comments

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑046 | The system shall let a user like and unlike posts, reviews and comments. Both operations are idempotent | Must | US‑032 |
| FR‑047 | The system shall let a user comment on posts and reviews (1–1000 characters) | Must | US‑033 |
| FR‑048 | The system shall let a user reply to a top‑level comment. Replies are one level deep | Should | US‑034 |
| FR‑049 | The system shall let a comment's author edit and delete it | Must | US‑035 |
| FR‑050 | The system shall let the author of a post or review delete comments on it | Should | US‑035 |

### C10 — Notifications

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑051 | The system shall create in‑app notifications for the events in DR‑40 | Must | US‑036 |
| FR‑052 | The system shall list the current user's notifications, newest first, paginated | Must | US‑036 |
| FR‑053 | The system shall report the user's unread notification count | Must | US‑037 |
| FR‑054 | The system shall let a user mark one notification, or all of them, as read | Must | US‑037 |
| FR‑083 | *(target scope, 2026‑12‑02; revised 2026‑12‑03)* The system shall send the followed user an email when someone starts following them, asynchronously, through ~~a configurable SMTP server (Mailpit in the local demo)~~ the **Amazon SES SMTP interface**, enabled by configuration and limited to explicitly allowed recipient addresses (one dedicated demonstration account in the SES sandbox); other users' emails are skipped, never redirected, and in‑app notifications are unaffected | Target‑mandatory · **implemented 2026‑12‑04, disabled by default; real SES demonstration pending** | US‑048 |

### Moderation and user management

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑055 | The system shall let an Admin hide and restore any post, review, comment or public diary entry, with a reason | Must | US‑038 |
| FR‑056 | The system shall let an Admin block and unblock a user account, with a reason | Must | US‑039 |
| FR‑057 | The system shall let an Admin list and filter user accounts (username, role, status) without exposing private data (DR‑55) | Must | US‑039 |
| FR‑058 | The system shall create the first Admin account from configuration through a bootstrap command | Must | US‑040 |
| FR‑059 | The system shall let an Admin promote a User to Admin or demote an Admin, keeping at least one active Admin | Should | US‑040 |

### C11 — Frontend

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑060 | The system shall provide a responsive single web frontend covering every Must story | Must | US‑041 |
| FR‑061 | The frontend shall be fully operable by keyboard and meet the accessibility target in NFR‑051 | Must | US‑042 |
| FR‑062 | Every data view shall have explicit loading, empty and error states | Must | US‑043 |

### C12 — Local deployment

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR‑063 | The system shall start all mandatory components with one command after prerequisites and `.env` configuration | Must | US‑044 |
| FR‑064 | The system shall provide an idempotent seed command that creates demo data | Must | US‑045 |
| FR‑065 | The system shall expose liveness and readiness health endpoints | Should | US‑046 |
| FR‑066 | The repository shall provide one command each to run linting and all automated test suites locally, plus a CI workflow that needs no public deployment | Must | US‑047 |

**Total: 66 functional requirements** (Must 51 · Should 12 · Could 3; v0.2). *Update (2026-12-02):* plus FR‑083 (target scope; implemented 2026‑12‑04, SES demonstration pending); FR‑016 and FR‑022 are mandatory for the target version.

---

## 6. User Stories and Acceptance Criteria

**Conventions used in every acceptance criterion (AC).**

- HTTP status codes describe the REST API contract. Error bodies follow NFR‑070 (RFC 9457 problem details with a machine‑readable `code`).
- `401` = no or invalid access token. `403` = authenticated but not allowed. `404` = the resource doesn't exist **or** the caller isn't allowed to know it exists (private or hidden content, see `docs/permission-matrix.md` §5). `409` = uniqueness conflict. `422` = validation failure, with field‑level errors. `429` = rate limited. `503` = an external dependency is unavailable.
- "Text" fields are trimmed before length checks. Lengths are counted in Unicode code points. A field that's empty after trimming counts as missing.
- Every list endpoint is paginated (DR‑60).
- Frontend behaviour mentioned in an AC is verified by E2E or component tests (NFR‑024/025).

---

### C1 — Registration, login and profiles

#### US‑001 — Register an account
- **Area:** Accounts · **Role:** Guest · **Priority:** Must · **Covers:** FR‑001
- **Story:** As a guest, I want to create an account with a username, email, display name and password, so that I can rate, review and interact with other listeners.
- **Acceptance criteria**
  1. *Given* a username, email, display name and password that are all valid and not taken, *when* I submit the registration form, *then* the API returns `201` with my public profile (no password or hash), a `USER` account is created, and I'm logged in (I receive tokens as in US‑002).
  2. *Given* a username that breaks DR‑01 (for example `ab`, `Bad Name!` or 31 characters), *when* I submit, *then* the API returns `422` with a field error on `username` and no account is created.
  3. *Given* a password that breaks DR‑03 (for example `password`, which has no upper‑case letter and no digit), *when* I submit, *then* the API returns `422` with a field error on `password` that states the policy.
  4. *Given* an invalid email format, *when* I submit, *then* `422` with a field error on `email`.
  5. *Given* the username is already taken (case‑insensitive), *when* I submit, *then* `409` with `code=username_taken`.
  6. *Given* the email is already registered (case‑insensitive), *when* I submit, *then* `409` with the generic `code=registration_conflict`. The response doesn't confirm that the email exists (PD‑03).
  7. *Given* the request contains `role`, `is_blocked` or any other unknown field, *when* I submit, *then* `422` (unknown fields are rejected) and no privileged attribute can be set.
  8. *Given* I'm already authenticated, *when* I open the registration page, *then* the frontend redirects me to my feed.
- **Dependencies:** B‑05 (identity module), NFR‑030.
- **Edge cases:** two concurrent registrations with the same username → exactly one succeeds and the other gets `409` (database unique constraint). Email `Ann@Example.com` vs `ann@example.com` → treated as equal. Leading/trailing spaces in the username → `422` (not trimmed silently, so what the user sees is what's stored). A display name made only of whitespace → `422`.

#### US‑002 — Log in
- **Area:** Accounts · **Role:** Guest · **Priority:** Must · **Covers:** FR‑002
- **Story:** As a registered user, I want to log in with my username or email and my password, so that I can use my account.
- **Acceptance criteria**
  1. *Given* valid credentials (by username or by email, case‑insensitive), *when* I log in, *then* `200` with an access token (lifetime ≤ 30 min, NFR‑031) and a refresh token, delivered as specified in Phase 3 (PD‑04).
  2. *Given* an unknown identifier **or** a wrong password, *when* I log in, *then* `401` with the same generic message `invalid_credentials` in both cases.
  3. *Given* my account is blocked, *when* I log in with a correct password, *then* `403` with `code=account_blocked`.
  4. *Given* 5 failed attempts for the same identifier from the same IP within 15 minutes, *when* I try again, *then* `429` with a `Retry-After` header, until the window expires (NFR‑038, Should).
  5. *Given* an empty identifier or password, *then* `422`.
- **Dependencies:** US‑001.
- **Edge cases:** an account whose username equals another account's email can't exist, because DR‑01 forbids `@` in usernames. Successful login resets the failed‑attempt counter. The password field isn't trimmed.

#### US‑003 — Stay signed in and log out
- **Area:** Accounts · **Role:** User · **Priority:** Must · **Covers:** FR‑003, FR‑004, FR‑005
- **Story:** As a user, I want my session to renew transparently and to end when I log out, so that I stay signed in safely.
- **Acceptance criteria**
  1. *Given* a valid, unused refresh token, *when* the client calls refresh, *then* `200` with a new access + refresh pair, and the old refresh token is revoked.
  2. *Given* a refresh token that was already used (rotated), *when* it's presented again, *then* `401`. *Should:* the whole token family of that session is revoked (reuse detection).
  3. *Given* an expired, malformed or wrongly signed token, *then* `401`.
  4. *Given* a **refresh** token is sent as a Bearer **access** token to any protected endpoint, *then* `401`.
  5. *Given* I'm logged in, *when* I log out, *then* `204`, my refresh token is revoked, and a later refresh with it returns `401`.
  6. *Given* an Admin blocks my account or I delete it, *when* I make my next request with a still‑valid access token, *then* `401`/`403` (FR‑005). There's no stale‑permission window.
  7. *Given* my access token expired while I was using the frontend, *when* a request fails with `401`, *then* the frontend refreshes once and retries the request. If the refresh fails, it sends me to the login page and keeps the URL I was trying to reach.
- **Dependencies:** US‑002.
- **Edge cases:** two browser tabs refreshing at the same time. One succeeds; the other must re‑read the new token instead of looping (frontend single‑flight refresh). Logging out with an already revoked token → `204` (idempotent).

#### US‑004 — View a user profile
- **Area:** Profiles · **Role:** Guest, User · **Priority:** Must · **Covers:** FR‑006
- **Story:** As a visitor, I want to see a user's music profile, so that I can understand their taste and decide whether to follow them.
- **Acceptance criteria**
  1. *Given* an existing, non‑blocked user, *when* I open `/u/{username}`, *then* I see display name, username, bio, avatar (or a placeholder), join date, favourites (if set), counts per FR‑006, and tabs: Reviews, Diary, Ratings, Posts, Followers, Following.
  2. *Given* I'm a Guest, *then* the profile is visible, but Follow and other interaction buttons ask me to log in.
  3. *Given* the username doesn't exist **or** belongs to a blocked user, *then* `404` (for non‑Admins).
  4. *Given* I'm viewing someone else's profile, *then* their email address and private diary entries are **never** included in the response.
  5. *Given* I'm viewing my own profile, *then* I also see my email and my private diary entries, each marked "Private".
  6. *Given* a user has no content in a tab, *then* that tab shows an empty state (US‑043).
- **Dependencies:** US‑001.
- **Edge cases:** the username in the URL with different case → same profile (case‑insensitive lookup; canonical URL in lower case). Hidden content is excluded from counts seen by others.

#### US‑005 — Edit my profile
- **Area:** Profiles · **Role:** User · **Priority:** Must · **Covers:** FR‑007
- **Story:** As a user, I want to edit my display name and bio, so that my profile represents me.
- **Acceptance criteria**
  1. *Given* a valid display name (1–50) and bio (0–300), *when* I save, *then* `200` and the new values appear on my profile.
  2. *Given* an over‑long value, *then* `422` with field errors, and nothing changes.
  3. *Given* I try to change `username`, `email`, `role` or `is_blocked` through this endpoint, *then* `422` (fields not allowed). Username is immutable (PD‑02). Email change is out of scope (A‑08).
  4. *Given* I'm a Guest, *then* `401`.
  5. *Given* I try to edit another user's profile (there's no endpoint for this; any attempt targets `/me`), *then* it isn't possible. Verified by a test that there's no user‑ID‑based profile update for Users.
- **Dependencies:** US‑004.
- **Edge cases:** a bio containing HTML/script → stored as‑is and rendered as plain text (NFR‑037). An empty bio clears it.

#### US‑006 — Manage my avatar
- **Area:** Profiles · **Role:** User · **Priority:** Must *(v0.2)* · **Covers:** FR‑008
- **Story:** As a user, I want to upload or remove a profile picture, so that others recognise me.
- **Acceptance criteria**
  1. *Given* a JPEG, PNG or WebP image ≤ 2 MB, *when* I upload it, *then* `200` with the avatar URL, and any previous avatar file is deleted.
  2. *Given* a file > 2 MB, *then* `413` or `422` with `code=file_too_large`.
  3. *Given* a file whose real content type (detected from magic bytes) isn't allowed (for example a renamed `.exe` or an SVG), *then* `422` with `code=unsupported_media_type`.
  4. *Given* I remove my avatar, *then* `204` and the profile shows the placeholder.
  5. *Given* the default local storage adapter, *then* uploads work without any cloud credentials (NFR‑003).
- **Dependencies:** US‑005, B‑10 (storage port).
- **Edge cases:** a storage write failure → `500` with no half‑updated profile (the database is updated only after the file is stored). The file name is generated by the server (no user‑supplied paths, NFR‑039).

#### US‑007 — Show my favourite albums and artists
- **Area:** Profiles · **Role:** User · **Priority:** Should · **Covers:** FR‑009
- **Story:** As a user, I want to pin up to four favourite albums and four favourite artists, so that visitors immediately see what defines my taste.
- **Acceptance criteria**
  1. *Given* up to 4 distinct album IDs in a chosen order, *when* I save, *then* `200` and the profile shows them in that order. The same applies to artists.
  2. *Given* 5 or more items, or duplicates, *then* `422`.
  3. *Given* an ID that isn't in the local catalog, *then* `422` with `code=unknown_album`/`unknown_artist`. The frontend picker only offers items from search (imported on selection, US‑013).
  4. *Given* I submit an empty list, *then* my favourites are cleared.
- **Dependencies:** US‑013, US‑016.
- **Edge cases:** none of the catalog data can be deleted in the MVP, so favourites can't point to a removed album.

#### US‑008 — Change my password
- **Area:** Accounts · **Role:** User · **Priority:** Should · **Covers:** FR‑010
- **Story:** As a user, I want to change my password, so that I can keep my account secure.
- **Acceptance criteria**
  1. *Given* the correct current password and a new password that meets DR‑03, *then* `204`. All my refresh tokens except the current session's are revoked.
  2. *Given* a wrong current password, *then* `403` with `code=invalid_current_password`. The failed‑attempt limit from US‑002 AC4 applies.
  3. *Given* a new password that breaks the policy or equals the current one, *then* `422`.
- **Dependencies:** US‑003.
- **Edge cases:** the change happens while another device is logged in → that device's next refresh fails with `401`.

#### US‑009 — Delete my account
- **Area:** Accounts · **Role:** User · **Priority:** Should · **Covers:** FR‑011
- **Story:** As a user, I want to delete my account, so that my data is removed when I leave.
- **Acceptance criteria**
  1. *Given* I confirm with my password, *then* `204`. *(v0.2)* In Identity, in one transaction, my account is tombstoned, my tokens are revoked (effective on my next request) and the avatar file is removed. My ratings, reviews, diary entries, posts, comments, likes, follows, favourites and notifications (sent and received) are hidden as soon as the deletion event is processed (≤ 2 s p95) and physically deleted within ≤ 60 s (DR‑70, NFR‑081).
  2. *Given* a wrong password, *then* `403` and nothing is deleted.
  3. *Given* I'm the **last active Admin**, *then* `409` with `code=last_admin`.
  4. *Given* other users replied to my comments, *then* my comments are deleted and their replies remain, attached to a "[deleted]" placeholder (DR‑52).
  5. *Given* deletion succeeded, *then* my username becomes available again only after it's no longer referenced (in the MVP it's released immediately).
- **Dependencies:** US‑003; all content modules (cascade behaviour).
- **Edge cases:** deleting an account with thousands of likes must finish within the CRUD target for deletes ×10 (≤ 2.5 s p95). Album aggregates are recalculated (FR‑034).

---

### C2 — Following

#### US‑010 — Follow and unfollow a user
- **Area:** Social graph · **Role:** User · **Priority:** Must · **Covers:** FR‑013, FR‑014
- **Story:** As a user, I want to follow and unfollow other listeners, so that my feed shows the people whose taste I care about.
- **Acceptance criteria**
  1. *Given* I don't follow user B, *when* I follow B, *then* `204`, B's follower count goes up by one, and B gets one `FOLLOW` notification (DR‑40).
  2. *Given* I already follow B, *when* I follow again, *then* `204`, nothing changes and **no** new notification is created (idempotent).
  3. *Given* I follow B, *when* I unfollow, *then* `204` and the count goes down by one. Unfollowing someone I don't follow → `204` with no change.
  4. *Given* I try to follow myself, *then* `422` with `code=self_follow`.
  5. *Given* B doesn't exist or is blocked, *then* `404`.
  6. *Given* I'm a Guest, *then* `401`.
  7. *Given* I unfollow B and follow again later, *then* no second `FOLLOW` notification is created if one already exists for this pair (DR‑42).
- **Dependencies:** US‑001.
- **Edge cases:** concurrent double‑follow → one row (unique constraint), both requests return `204`. Following doesn't need approval, because all profiles are public (DR‑50).

#### US‑011 — See followers and following
- **Area:** Social graph · **Role:** Guest, User · **Priority:** Must · **Covers:** FR‑015
- **Story:** As a visitor, I want to browse who a user follows and who follows them, so that I can discover other listeners.
- **Acceptance criteria**
  1. *Given* a user's profile, *when* I open Followers or Following, *then* I get a paginated list (page size 20) of username, display name and avatar, newest relationships first.
  2. *Given* I'm authenticated, *then* each entry shows whether I follow that user, and a Follow/Unfollow button (except for myself).
  3. *Given* blocked users are in the list, *then* they're excluded for non‑Admins.
  4. *Given* the profile doesn't exist, *then* `404`.
- **Dependencies:** US‑010.
- **Edge cases:** a list changes between pages → cursor pagination prevents duplicates and skipped entries.

#### US‑012 — Find users
- **Area:** Discovery · **Role:** Guest, User · **Priority:** ~~Should~~ mandatory for the target version (2026‑12‑02) · **Covers:** FR‑016
- **Story:** As a visitor, I want to search users by name, so that I can find friends and interesting listeners.
- **Acceptance criteria**
  1. *Given* a query of 2–50 characters, *then* up to 20 users whose username or display name starts with the query (case‑insensitive) are returned, exact username matches first.
  2. *Given* a query of < 2 characters, *then* `422`.
  3. Blocked users aren't returned to non‑Admins. Emails are never searchable.
- **Dependencies:** US‑001.
- **Edge cases:** a query with SQL wildcard characters (`%`, `_`) → treated literally.
- **Target scope note (2026-12-02):** mandatory for the target version; *2026‑12‑04:* **implemented** (`GET /users`, People tab on `/search`). The agreed minimum adds pagination (20 per page) and a link from each result to the existing profile. Deleted accounts are never returned; blocked accounts only to Admins, marked (P02, C05). API in `api-design.md` §4.2; design in `planned-features.md` §2.

---

### C3 — Catalog integration

#### US‑013 — Import album metadata on demand
- **Area:** Catalog · **Role:** System (triggered by Guest/User actions) · **Priority:** Must · **Covers:** FR‑017…FR‑020, FR‑023 · **External dependency:** MusicBrainz, Cover Art Archive
- **Story:** As a user, I want albums I find through search to open with correct metadata and artwork, so that I can rate and review any album, not only pre‑loaded ones.
- **Acceptance criteria**
  1. *Given* live mode and an external search result with MBID *X* that isn't stored locally, *when* I open it, *then* the system fetches the release group (with artist credits and genres), stores the album, its artists and genres, records the Cover Art Archive front‑image URL, and returns the album page (`200`).
  2. *Given* album *X* is already stored, *when* it's opened again within the TTL, *then* **no** external request is made.
  3. *Given* album *X* is stored and older than the TTL, *when* it's opened, *then* the stored data is returned immediately and a refresh is attempted. A failed refresh doesn't change the stored data (FR‑020, Should).
  4. *Given* the MBID refers to a release group whose primary type isn't Album or EP, *then* `422` with `code=unsupported_release_type`.
  5. *Given* the MBID is syntactically invalid, *then* `422`. *Given* MusicBrainz returns 404, *then* `404`.
  6. *Given* MusicBrainz is unreachable, times out or returns 503 after the retries in NFR‑063, *then* the API returns `503` with `code=catalog_unavailable` and a `Retry-After` header, and nothing partial is stored (DR‑24).
  7. *Given* two users open the same unstored MBID at the same moment, *then* exactly one album row exists afterwards (upsert by MBID, DR‑25).
  8. *Given* any album or artist page, *then* "Metadata: MusicBrainz" attribution with a link to the MusicBrainz entity is visible (FR‑023, EXT‑004).
  9. Every outgoing request carries the configured User‑Agent (EXT‑002), and the global rate is ≤ 1 request/s (EXT‑001, NFR‑060). Verified by an adapter test with a fake clock.
- **Dependencies:** B‑12, B‑13.
- **Edge cases:** no cover art → placeholder image with alt text. Release date known only as a year or year‑month → stored with its precision (DR‑22). An artist credit with several artists → all are linked, in order. A genre missing from the local table → created from the MusicBrainz genre name. MusicBrainz changes (merges) an MBID → a lookup returns the new MBID. We store the canonical one and keep the old one as an alias (Could; otherwise documented as a known limitation).

#### US‑014 — Use the catalog offline with fixtures
- **Area:** Catalog · **Role:** Developer / evaluator · **Priority:** Must · **Covers:** FR‑021
- **Story:** As a developer or examiner, I want the application to work without access to MusicBrainz, so that demos, tests and evaluation are reproducible.
- **Acceptance criteria**
  1. *Given* `CATALOG_MODE=offline`, *then* no outbound HTTP request to MusicBrainz or Cover Art Archive is made. Verified by a test that fails on any network call.
  2. *Given* offline mode and the seed fixtures (≥ 200 albums, ≥ 100 artists, real MBIDs), *then* search, album pages, rating, review, diary, post‑with‑album and feed stories all pass.
  3. *Given* offline mode, *when* I search for an album that isn't in the fixtures, *then* I get an empty‑state message "Not found in the local catalog (offline mode)" and no error.
  4. *Given* the automated test suites, *then* they run in offline mode or with recorded HTTP fixtures only (NFR‑027).
  5. Fixture artwork *(v0.2)*: in offline mode, albums show **generated placeholders** (no cover images are stored in the repository, A‑05), so pages render with the network disconnected.
- **Dependencies:** B‑14.
- **Edge cases:** switching from offline to live keeps the existing data (same MBIDs). Fixture files are versioned and their source is attributed (CC0 core data, EXT‑004).

#### US‑015 — View an artist page
- **Area:** Catalog · **Role:** Guest, User · **Priority:** ~~Should~~ mandatory for the target version, minimal scope (2026‑12‑02) · **Covers:** FR‑022
- **Story:** As a listener, I want an artist page listing their albums and EPs, so that I can explore a discography.
- **Acceptance criteria**
  1. *Given* a stored artist, *then* the page shows name, type/country (if known), genres and their albums/EPs sorted by first release date, with the average community rating for each album if it has any ratings.
  2. *Given* live mode and the artist's discography wasn't fetched within the TTL, *then* the system browses MusicBrainz release groups (type album|ep, ≤ 100 per request) and stores **stubs** (title, MBID, date, type). Full details are imported when an album is opened.
  3. *Given* the external service is unavailable, *then* the page shows the locally known albums and a non‑blocking notice.
  4. Unknown artist ID → `404`.
- **Dependencies:** US‑013.
- **Edge cases:** artists with > 100 release groups → only the first page is fetched in the MVP, with a "View more on MusicBrainz" link (avoids long chains of rate‑limited calls).
- **Target scope note (2026-12-02):** mandatory for the target version in a minimal form; *2026‑12‑04:* **implemented** in that form (`GET /artists/{id}`, `/artists/:artistId`); AC2 and genres are not implemented. The agreed minimum is the artist name and the artist's Albums/EPs from the local catalog, reached from the album page, with MusicBrainz attribution, working offline (AC1 without genres, AC3, AC4). AC2 (live discography browse with stubs) is outside the agreed minimum and is an open question (`planned-features.md` §3.4, AQ‑1). *Decided 2026‑12‑08:* AC2 is **not built and not reported as met**; the incomplete discography (local Albums/EPs only) is a deliberate limitation. Genres are not shown and no model is added for them (AQ‑2).

---

### C4 — Album search and detail

#### US‑016 — Search for albums
- **Area:** Catalog · **Role:** Guest, User · **Priority:** Must · **Covers:** FR‑024 · **External dependency:** MusicBrainz (live mode)
- **Story:** As a listener, I want to search albums by title or artist, so that I can find the album I want to rate, log or talk about.
- **Acceptance criteria**
  1. *Given* a query of 2–100 characters, *then* results show title, primary artist credit, year, type (Album/EP) and a cover thumbnail. Up to 20 per page.
  2. *Given* live mode, *then* local matches come first, followed by MusicBrainz matches not already stored, with duplicates removed by MBID (DR‑25). External results are marked as not yet imported only internally; to the user they look the same.
  3. *Given* live mode and MusicBrainz is unavailable or the rate limiter can't serve the request within 3 s, *then* the API returns `200` with local results and `external_status="unavailable"`, and the UI shows "Some results may be missing" (DR‑24).
  4. *Given* the identical query was answered from MusicBrainz within the last 24 h, *then* the cached external result is reused (NFR‑062).
  5. *Given* a query < 2 characters or > 100 characters, *then* `422`.
  6. *Given* no results, *then* an empty state suggests checking the spelling.
  7. Singles, broadcasts and other non‑Album/EP primary types aren't returned (DR‑20).
- **Dependencies:** US‑013/US‑014.
- **Edge cases:** Lucene special characters in the query (`"`, `:`, `(`) are escaped before the external call. Non‑Latin titles (for example Cyrillic or Japanese) are searchable locally (Unicode‑aware case folding). Searching works for Guests, but the external call is still globally rate‑limited (NFR‑060).

#### US‑017 — View an album page
- **Area:** Catalog · **Role:** Guest, User · **Priority:** Must · **Covers:** FR‑025, FR‑026, FR‑028, FR‑023
- **Story:** As a listener, I want an album page with details, community ratings and reviews, so that I can decide whether to listen and see what others think.
- **Acceptance criteria**
  1. *Given* a stored album, *then* the page shows artwork (alt text "Cover of {title} by {artist}"), title, artist credit with links to artist pages, first release date (at its stored precision), type, genres, average rating (one decimal, e.g. "3.8") and rating count, and the 5 most recent visible reviews, with a link to all reviews.
  2. *Given* the album has no ratings, *then* "No ratings yet" is shown instead of an average.
  3. *Given* I'm authenticated, *then* I also see my rating (editable), my review (or a "Write a review" button), and how many times I've logged the album.
  4. *Should:* a rating distribution chart with 10 buckets, with a text alternative.
  5. *Could:* "Listen on…" outbound links taken from MusicBrainz URL relationships (rel="noopener noreferrer").
  6. MusicBrainz attribution is visible (FR‑023).
  7. Unknown local album ID → `404`.
- **Dependencies:** US‑013, US‑019, US‑020.
- **Edge cases:** reviews or ratings by blocked users, and hidden reviews, are excluded from the averages and lists shown to non‑Admins (DR‑54).

#### US‑018 — Browse albums by genre
- **Area:** Discovery · **Role:** Guest, User · **Priority:** Could · **Covers:** FR‑027
- **Story:** As a listener, I want to browse stored albums by genre, so that I can discover music in a style I like.
- **Acceptance criteria**
  1. *Given* a genre, *then* a paginated list of locally stored albums with that genre, sortable by average rating or by number of ratings.
  2. Unknown genre → `404`.
- **Dependencies:** US‑013.
- **Edge cases:** albums without ratings sort last when sorting by rating.

---

### C5 — Ratings and reviews

#### US‑019 — Rate an album
- **Area:** Ratings · **Role:** User · **Priority:** Must · **Covers:** FR‑029, FR‑034
- **Story:** As a user, I want to give an album a star rating and change it later, so that my profile reflects my current opinion.
- **Acceptance criteria**
  1. *Given* I haven't rated album A, *when* I rate it 4.5, *then* `200`. My rating is stored, A's count goes up by one and its average is recalculated, and a `RATING` feed item is created (DR‑31).
  2. *Given* I already rated A, *when* I set 3.0, *then* `200`. The rating is updated (still one rating per user per album, DR‑10), the average is recalculated, and **no** new feed item is created (the existing one shows the new value, DR‑31).
  3. *Given* a value outside 0.5–5.0 or not a multiple of 0.5 (for example 0, 5.5, 3.3), *then* `422`.
  4. *Given* I remove my rating, *then* `204`. The aggregates are recalculated and the `RATING` feed item is removed. My review (if any) stays, now without a rating.
  5. *Given* I'm a Guest, *then* `401`, and the UI asks me to log in.
  6. *Given* the album ID is unknown, *then* `404`.
  7. The star control is keyboard operable (arrow keys change by 0.5) and announces its value (NFR‑052).
- **Dependencies:** US‑013.
- **Edge cases:** concurrent rating updates by the same user → the last write wins, still one row. Concurrent ratings by many users → the aggregate stays exact (computed in the same transaction, or computed on read; decided in Phase 3).

#### US‑020 — Write a review
- **Area:** Reviews · **Role:** User · **Priority:** Must · **Covers:** FR‑030, FR‑033
- **Story:** As a user, I want to write a short reaction or a longer review of an album, so that I can share my opinion with followers and the community.
- **Acceptance criteria**
  1. *Given* I have no review for album A, *when* I submit text of 1–5000 characters, *then* `201`. The review appears on the album page, on my profile, and in my followers' feeds (DR‑30).
  2. *Given* I submit a review together with a rating, *then* the rating is set via the US‑019 rules in the same transaction, and the feed shows **one** `REVIEW` item that includes the rating (no extra `RATING` item, DR‑31).
  3. *Given* I submit a review without a rating, *then* it's accepted (DR‑14), and it shows "No rating".
  4. *Given* I already have a review for A, *then* `409` with `code=review_exists` and a link to edit it (DR‑14).
  5. *Given* empty or > 5000 characters, *then* `422`.
  6. *Given* I'm a Guest, *then* `401`.
- **Dependencies:** US‑019.
- **Edge cases:** text with line breaks keeps them on display. HTML is shown literally. Emoji count as code points.

#### US‑021 — Edit or delete my review
- **Area:** Reviews · **Role:** User (owner) · **Priority:** Must · **Covers:** FR‑031
- **Story:** As a review author, I want to edit or delete my review, so that I can correct or withdraw my opinion.
- **Acceptance criteria**
  1. *Given* I'm the author, *when* I edit the text, *then* `200`, `edited_at` is set, and an "edited" marker is shown. The feed position stays the same (ordering uses `created_at`, DR‑33).
  2. *Given* I'm the author, *when* I delete, *then* `204`. The review, its likes, comments and related notifications are removed. My rating is **not** removed (DR‑15).
  3. *Given* I'm another User, *when* I try to edit or delete it, *then* `403`.
  4. *Given* I'm an Admin and not the author, *when* I try to edit, *then* `403`. An Admin can only hide it (US‑038).
  5. *Given* the review doesn't exist, *then* `404`.
  6. *Given* the review is hidden by an Admin, *then* I can still delete it but not edit it (`409`, `code=content_hidden`).
- **Dependencies:** US‑020.
- **Edge cases:** editing while someone is commenting → the comment is kept. Optimistic concurrency isn't required in the MVP; the last write wins.

#### US‑022 — Read community reviews of an album
- **Area:** Reviews · **Role:** Guest, User · **Priority:** Must · **Covers:** FR‑032, FR‑033
- **Story:** As a listener, I want to read all reviews of an album, so that I can learn what the community thinks.
- **Acceptance criteria**
  1. *Given* an album with reviews, *then* a paginated list (20 per page) shows author, the author's current rating, text (long reviews truncated at 600 characters with "Read more"), date, like count and comment count.
  2. *Given* `sort=recent` (default) or `sort=popular` (likes, then recency), *then* the order follows the choice. Any other value → `422`.
  3. Hidden reviews and reviews by blocked users are excluded for everyone except Admins and the hidden review's own author.
  4. *Given* no reviews, *then* the empty state invites me to write the first one.
- **Dependencies:** US‑020.
- **Edge cases:** popularity ties are broken by `created_at` then `id`, so pagination stays stable.

---

### C6 — Listening diary

#### US‑023 — Log a listen
- **Area:** Diary · **Role:** User · **Priority:** Must · **Covers:** FR‑035
- **Story:** As a user, I want to record that I listened to an album on a certain day, with an optional rating and note, so that I keep a history of my listening.
- **Acceptance criteria**
  1. *Given* an album and a date that's not in the future (DR‑21), *when* I log it, *then* `201` and the entry appears in my diary.
  2. *Given* I include a rating, *then* the entry stores it as a snapshot **and** my current album rating is set to that value (DR‑12). The feed shows one `DIARY` item that includes the rating, with no separate `RATING` item (DR‑31).
  3. *Given* I include a note (≤ 1000 characters), *then* it's stored. *Given* > 1000 characters, *then* `422`.
  4. *Given* I already logged album A before, *when* I log it again, *then* a new entry is created and marked as a re‑listen (DR‑16).
  5. *Given* a date later than today + 1 day (timezone tolerance) or earlier than 1900‑01‑01, *then* `422`.
  6. *Given* I don't give a date, *then* it defaults to today (client local date).
  7. *Given* I'm a Guest, *then* `401`.
- **Dependencies:** US‑013, US‑019.
- **Edge cases:** logging the same album twice on the same day is allowed (DR‑16). A date before the album's release date is allowed, because release dates are often imprecise (A‑10).

#### US‑024 — View a diary
- **Area:** Diary · **Role:** Guest, User · **Priority:** Must · **Covers:** FR‑036
- **Story:** As a listener, I want to see my own or another user's diary chronologically, so that I can follow a history of music activity.
- **Acceptance criteria**
  1. *Given* a user with entries, *then* the diary lists entries by `listened_on` descending, then `created_at` descending, grouped by month, 30 per page.
  2. Each entry shows the date, album (cover, title, artist), rating snapshot, re‑listen marker, and a note excerpt.
  3. *Given* I view someone else's diary, *then* private and hidden entries aren't included, and the counts exclude them.
  4. *Given* I view my own diary, *then* private entries are included and marked.
  5. *Should:* filter by year (`?year=2026`). An invalid year → `422`.
- **Dependencies:** US‑023.
- **Edge cases:** a private entry's ID requested directly by another user → `404` (doesn't reveal that it exists).

#### US‑025 — Edit or delete a diary entry
- **Area:** Diary · **Role:** User (owner) · **Priority:** Must · **Covers:** FR‑037
- **Story:** As a diary owner, I want to fix or remove entries, so that my history stays accurate.
- **Acceptance criteria**
  1. *Given* I own the entry, *when* I change date, rating snapshot, note or privacy, *then* `200`. Editing a diary rating **doesn't** change my current album rating (DR‑12).
  2. *Given* I own the entry, *when* I delete it, *then* `204`, along with its feed item. My album rating isn't affected.
  3. *Given* it's another user's entry, *then* `403` for a public entry and `404` for a private one.
  4. Validation as in US‑023 → `422`.
- **Dependencies:** US‑023.
- **Edge cases:** deleting the only entry for an album removes the re‑listen marker from nothing (no cascade needed). Later entries keep their re‑listen marker, because the marker is computed on read (DR‑16).

#### US‑026 — Keep a diary entry private
- **Area:** Diary · **Role:** User (owner) · **Priority:** Should · **Covers:** FR‑038
- **Story:** As a user, I want to keep some listens private, so that I can log everything without sharing everything.
- **Acceptance criteria**
  1. *Given* I create or edit an entry with `visibility=private`, *then* it's visible only to me. It doesn't appear in any feed, profile count seen by others, or another user's API response, and it isn't visible to Admins either (DR‑55).
  2. *Given* a private entry with a rating, *then* the rating snapshot stays private. My **album rating** (set at creation per DR‑12) is public as usual, and the UI warns me about this when I log a private entry with a rating.
  3. *Given* I switch an entry from private to public, *then* a feed item appears with the entry's original `created_at` (it isn't bumped to the top).
- **Dependencies:** US‑023.
- **Edge cases:** private entries can't be liked or commented on, and have no comments in the MVP anyway (DR‑46).

---

### C7 — Posts

#### US‑027 — Publish a music post
- **Area:** Posts · **Role:** User · **Priority:** Must · **Covers:** FR‑039
- **Story:** As a user, I want to publish short thoughts about music, optionally about a specific album, so that I can share ideas outside formal reviews.
- **Acceptance criteria**
  1. *Given* text of 1–500 characters, *then* `201` and the post appears on my profile and in my followers' feeds.
  2. *Given* I attach an album (picked via search, US‑016), *then* the post shows an album card linking to the album page.
  3. *Given* empty text or > 500 characters, *then* `422`. A character counter is shown in the UI.
  4. *Given* the attached album ID is unknown, *then* `422` with `code=unknown_album`.
  5. *Given* I'm a Guest, *then* `401`.
- **Dependencies:** US‑001; US‑013 (attachment).
- **Edge cases:** more than one attached album → `422` (one maximum, PD‑09). URLs in text are shown as plain text, not auto‑linked (avoids building link sanitising in the MVP).

#### US‑028 — Edit or delete my post
- **Area:** Posts · **Role:** User (owner) · **Priority:** Must · **Covers:** FR‑040
- **Story:** As a post author, I want to edit or delete my posts, so that I can fix mistakes or remove content.
- **Acceptance criteria**
  1. Author edits the text or album attachment → `200`, and the post is marked "edited". Same validation as US‑027.
  2. Author deletes → `204`. The post, its comments, its likes and related notifications are removed.
  3. Non‑author User → `403`. Admin who isn't the author → `403` for edit, while hide is allowed (US‑038).
  4. Unknown post → `404`. Editing a hidden post → `409` (`content_hidden`).
- **Dependencies:** US‑027.
- **Edge cases:** deleting a post with many comments finishes in one transaction.

#### US‑029 — View posts
- **Area:** Posts · **Role:** Guest, User · **Priority:** Must · **Covers:** FR‑041
- **Story:** As a visitor, I want to open a post and see a user's posts, so that I can read the conversation around it.
- **Acceptance criteria**
  1. Post detail shows author, text, album card, timestamps, like count, and comments with their replies (paginated, oldest first).
  2. The profile Posts tab lists the user's posts, newest first, 20 per page.
  3. A hidden post, or a post by a blocked author → `404` for non‑Admins (the author sees their own hidden post with a "Hidden by moderator" banner).
- **Dependencies:** US‑027.
- **Edge cases:** a post whose album was refreshed shows the current album metadata.

---

### C8 — Unified feed

#### US‑030 — Read my home feed
- **Area:** Feed · **Role:** User · **Priority:** Must · **Covers:** FR‑042…FR‑044
- **Story:** As a user, I want one chronological feed of posts, reviews, ratings and listens from the people I follow, so that I can keep up with their music activity in one place.
- **Acceptance criteria**
  1. *Given* I follow users B and C, *then* my feed contains the visible feed items (DR‑30) of B, C and myself, ordered by `created_at` descending, then `id` descending.
  2. *Given* 45 eligible items, *when* I load pages of 20, *then* I get 20 + 20 + 5 items with no duplicates or gaps, using the opaque `next_cursor`. The last page has `next_cursor = null`.
  3. *Given* new items are created while I'm paging, *then* later pages aren't affected (keyset pagination); new items appear when I reload from the top.
  4. *Given* a `limit` > 50 or < 1, or a malformed cursor, *then* `422`.
  5. Each item contains the type, actor, album summary (if any), rating (if any), text excerpt, like count, comment count and `liked_by_me` (FR‑044). The frontend renders it **without** extra API calls per item.
  6. Hidden items, private diary entries, and items by blocked users are never included.
  7. *Given* I unfollow B, *then* B's items disappear from my feed on the next load (computed on read, no stale fan‑out; strategy confirmed in Phase 3).
  8. *Given* I follow nobody and have no activity, *then* the empty state suggests searching albums and links to the explore feed (US‑031).
  9. *Given* I'm a Guest, *then* `401`, and the frontend shows the explore feed instead.
  10. The performance target in NFR‑010 is met at dataset D‑1.
- **Dependencies:** US‑010, US‑019, US‑020, US‑023, US‑027.
- **Edge cases:** items with identical timestamps → stable order by `id`. Deleting content removes its item. A rating changed after the fact shows its current value. A review and a rating of the same album by the same user → one `REVIEW` item (DR‑31).

#### US‑031 — Explore recent community activity
- **Area:** Feed / Discovery · **Role:** Guest, User · **Priority:** Must *(v0.2)* · **Covers:** FR‑045
- **Story:** As a visitor, I want to browse recent public activity from everyone, so that I can discover albums and users before I follow anyone.
- **Acceptance criteria**
  1. The feed shows all visible feed items from all non‑blocked users, newest first, with the same pagination and item shape as US‑030.
  2. *Should:* a filter by item type (`type=review|post|diary|rating`). Any other value → `422`.
  3. Guests can read it; interaction buttons ask them to log in.
- **Dependencies:** US‑030.
- **Edge cases:** the same performance budget as the home feed (NFR‑010).

---

### C9 — Likes and comments

#### US‑032 — Like and unlike
- **Area:** Interactions · **Role:** User · **Priority:** Must · **Covers:** FR‑046
- **Story:** As a user, I want to like posts, reviews and comments, so that I can show appreciation quickly.
- **Acceptance criteria**
  1. Liking a visible target I haven't liked → `204`. The count goes up by one, and the target's author gets a `LIKE` notification (not if I'm the author, DR‑41).
  2. Liking again → `204` with no change and no new notification (idempotent).
  3. Unliking → `204` and the count goes down by one. Unliking something I haven't liked → `204` with no change.
  4. Unknown, hidden or private target → `404`. Unsupported target type (for example a diary entry or a user) → `422`/`404` by route design (DR‑46).
  5. Guest → `401`.
  6. The UI updates optimistically and rolls back if the request fails, announcing the result to screen readers.
- **Dependencies:** US‑020, US‑027, US‑033.
- **Edge cases:** liking my own content is allowed and doesn't notify anyone. Concurrent double‑like → one row (unique constraint).

#### US‑033 — Comment on a post or review
- **Area:** Interactions · **Role:** User · **Priority:** Must · **Covers:** FR‑047
- **Story:** As a user, I want to comment on posts and reviews, so that I can discuss music with others.
- **Acceptance criteria**
  1. Text of 1–1000 characters on a visible post or review → `201`. The comment appears oldest‑first under the target, the target's comment count goes up, and the target's author gets a `COMMENT` notification (not for self‑comments).
  2. Empty or > 1000 characters → `422`.
  3. A hidden, private, unknown or deleted target → `404`.
  4. Guest → `401`.
- **Dependencies:** US‑020, US‑027.
- **Edge cases:** comments on diary entries aren't supported in the MVP (DR‑46).

#### US‑034 — Reply to a comment
- **Area:** Interactions · **Role:** User · **Priority:** Should · **Covers:** FR‑048
- **Story:** As a user, I want to reply to a specific comment, so that conversations stay readable.
- **Acceptance criteria**
  1. Replying to a top‑level comment → `201`. The reply is shown indented under it, and the parent comment's author gets a `REPLY` notification (not for self‑replies). The target's author also gets a `COMMENT` notification, unless they're the parent comment's author, so nobody gets two notifications for one action (DR‑43).
  2. Replying to a reply → the reply is attached to the same top‑level parent (one level deep, DR‑51), and the author of the reply being answered gets the `REPLY` notification.
  3. The parent belongs to a different target than the request → `422`.
- **Dependencies:** US‑033.
- **Edge cases:** a parent deleted while I'm typing → `404`, and the UI keeps my text.

#### US‑035 — Edit or delete comments
- **Area:** Interactions · **Role:** User (comment owner or content owner) · **Priority:** Must (own comment) / Should (content owner) · **Covers:** FR‑049, FR‑050
- **Story:** As a commenter, I want to edit or delete my comments, and as a post or review author, I want to remove comments on my content, so that discussions stay accurate and civil.
- **Acceptance criteria**
  1. The comment's author edits → `200`, marked "edited". The author deletes → `204`.
  2. The author of the post/review the comment belongs to deletes someone else's comment → `204` (Should). They **can't edit** it (`403`).
  3. Any other User → `403`. An Admin who isn't the author: edit → `403`; hide → allowed (US‑038).
  4. Deleting a top‑level comment that has replies → the comment becomes a "[deleted]" placeholder (text removed, author unlinked), and its replies stay (DR‑52). Without replies, it's removed completely.
- **Dependencies:** US‑033.
- **Edge cases:** deleting a comment also removes its likes and notifications.

---

### C10 — Notifications

#### US‑036 — Receive notifications
- **Area:** Notifications · **Role:** User · **Priority:** Must · **Covers:** FR‑051, FR‑052
- **Story:** As a user, I want to be notified when someone follows me or interacts with my content, so that I can respond and keep the conversation going.
- **Acceptance criteria**
  1. *(v0.2)* Events in DR‑40 create exactly one notification for the recipient. The triggering action writes an outbox event in its own transaction; the Notification Service creates the notification asynchronously within ≤ 2 s p95 (NFR‑082). Duplicate deliveries and re‑triggered actions don't create duplicates (DR‑42).
  2. `GET /notifications` returns my notifications only, newest first, 20 per page, with actor (username, avatar), type, target summary, `created_at` and `read` status.
  3. Notifications whose target was deleted are deleted with it. Notifications whose actor is now blocked aren't returned.
  4. Another user's notifications are never accessible: no endpoint takes a user ID, and requesting another user's notification ID → `404`.
  5. Guest → `401`.
  6. The frontend polls the unread count every 60 s while the tab is visible, and the poll stops while it's hidden (NFR‑054, PD‑14).
- **Dependencies:** US‑010, US‑032, US‑033, US‑034.
- **Edge cases:** an action by a user on their own content → no notification (DR‑41). A burst of 50 likes → 50 notifications in the MVP (grouping is a Could).

#### US‑037 — Track unread notifications
- **Area:** Notifications · **Role:** User · **Priority:** Must · **Covers:** FR‑053, FR‑054
- **Story:** As a user, I want an unread badge and the ability to mark notifications as read, so that I can tell what's new.
- **Acceptance criteria**
  1. `GET /notifications/unread-count` returns the number of my unread notifications (capped in the UI as "99+").
  2. Marking one notification as read → `204`, and the count goes down by one. Repeating it → `204` (idempotent).
  3. "Mark all as read" → `204`, and the count becomes 0. Notifications created after the request started remain unread.
  4. Opening a notification navigates to its target and marks it as read.
  5. Marking a notification that isn't mine → `404`.
- **Dependencies:** US‑036.
- **Edge cases:** the badge has an accessible name ("3 unread notifications").

#### US‑048 — Receive an email when someone follows me *(target scope, 2026‑12‑02; implemented 2026‑12‑04, disabled by default; AC6 needs the real SES demonstration, not yet run)*
- **Area:** Notifications · **Role:** User · **Priority:** mandatory for the target version · **Covers:** FR‑083
- **Story:** As a user, I want an email when someone starts following me, so that I notice new followers without opening the app.
- **Acceptance criteria** (full list in `planned-features.md` §1.5)
  1. *Given* the email channel is enabled and B follows me for the first time, *then* I get the in‑app FOLLOW notification as before and one email naming B with a link to B's profile. The follow request doesn't wait for the email.
  2. *Given* B unfollows and follows me again, or the event is delivered twice, *then* no second email is created.
  3. *Given* SMTP is unavailable *(2026‑12‑03: SES unreachable or rejecting the credentials or the message)*, *then* the in‑app notification is unaffected and the email is retried a limited number of times. Delivery is at least once per job, not exactly once.
  4. *Given* I am blocked or deleted, or B is blocked or deleted before sending, *then* no email is sent. Deleting my account removes my address from the Notification Service.
  5. No API response exposes another user's email (DR‑55); Core never receives it.
  6. *(2026‑12‑03)* *Given* I am the allowed demonstration recipient, *then* the message is accepted by SES **and** actually appears in my mailbox; acceptance by SES alone does not satisfy this criterion.
  7. *(2026‑12‑03)* *Given* my address is not on the allow‑list, *then* I still get the in‑app notification, no message is sent to me and none is redirected to the allowed address.
  8. *(2026‑12‑03)* *Given* no SES settings (email disabled, the default), *then* the local start works as before and in‑app notifications work.
  9. *(2026‑12‑08, author's decision EQ‑2; implemented and tested 2026‑12‑09, B‑54)* *Given* I turned off "Email me when someone follows me" in Settings, *then* new follows still create the in‑app notification and no email is sent to me (`planned-features.md` §1.10).
- **Dependencies:** US‑010, US‑036.
- **Edge cases:** ~~in the local demo, mail goes to Mailpit, which accepts and stores messages locally and delivers nothing to real mailboxes~~ *(superseded 2026‑12‑03)*. The demonstration uses the SES sandbox: only verified addresses can receive mail, at most 200 messages per 24 hours and 1 per second. Sending real messages needs internet access and SES SMTP credentials kept outside the repository and the logs (`planned-features.md` §1.4).

---

### Moderation and user management

#### US‑038 — Hide and restore content
- **Area:** Moderation · **Role:** Admin · **Priority:** Must · **Covers:** FR‑055
- **Story:** As an Admin, I want to hide inappropriate posts, reviews, comments and public diary entries, so that the community stays usable without destroying evidence.
- **Acceptance criteria**
  1. Admin hides a visible item with a reason (1–500 characters) → `204`. The item disappears from feeds, lists, counts and aggregates for everyone except its author and Admins. A moderation record (who, what, when, reason) is stored.
  2. The author sees their own hidden item with a banner "Hidden by a moderator: {reason}", can delete it, and can't edit it.
  3. Admin restores → `204`, and the item is visible again in its original feed position.
  4. A User (non‑Admin) calling hide/restore → `403`. A Guest → `401`.
  5. Hiding a private diary entry → `404` (Admins can't see private entries, DR‑55).
  6. Hiding an already hidden item → `409` (`already_hidden`). Restoring a visible item → `409`.
- **Dependencies:** content stories; B‑26.
- **Edge cases:** hiding a review doesn't change the album aggregate. Ratings carry no text and aren't moderated individually (PD‑16); a user's ratings are excluded only while that user is blocked (DR‑13). Hiding a top‑level comment also hides its replies from view.

#### US‑039 — Block and unblock a user
- **Area:** Moderation / user management · **Role:** Admin · **Priority:** Must · **Covers:** FR‑056, FR‑057, FR‑005
- **Story:** As an Admin, I want to block abusive accounts and find accounts quickly, so that I can stop harm.
- **Acceptance criteria**
  1. Admin lists users with filters `username` (prefix), `role` and `status` (active/blocked), sorted by `created_at` or `username` (whitelisted), 20 per page. The response contains id, username, display name, role, status and `created_at` *(v0.2: no content counts; Identity doesn't hold them, and the admin UI links to the profile)*. It **doesn't** contain email, password hash, tokens, notifications or private diary data (DR‑55).
  2. Admin blocks a user with a reason → `204`. Within the user's next request, all their tokens stop working (FR‑005). Their content is hidden from others (DR‑53). Their ratings are excluded from aggregates.
  3. Unblocking → `204`. Login works again and the content becomes visible again.
  4. An Admin blocking themselves → `409` (`cannot_block_self`). Blocking the last active Admin → `409` (`last_admin`).
  5. A User calling these endpoints → `403`. A Guest → `401`.
  6. A blocked user who tries to log in → `403` (`account_blocked`) (US‑002 AC3).
- **Dependencies:** US‑003; B‑26.
- **Edge cases:** blocking a user who's mid‑session in the frontend → the next API call fails, and the UI shows "Your account has been blocked". Follows of and by the blocked user are kept but ignored in feeds while the block lasts.

#### US‑040 — Bootstrap and manage Admins
- **Area:** User management / deployment · **Role:** Developer (bootstrap), Admin (promotion) · **Priority:** Must (bootstrap) / Should (promotion) · **Covers:** FR‑058, FR‑059
- **Story:** As the operator, I want a first Admin created from configuration, and Admins able to promote others, so that no manual database edits are needed.
- **Acceptance criteria**
  1. *Given* `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, *when* the bootstrap/seed command runs, *then* an Admin with those credentials exists. Running it again changes nothing (idempotent), and the password is never printed.
  2. *Given* the variables are missing, *then* the command exits non‑zero with a clear message and no account is created.
  3. *Should:* an Admin changes another user's role USER↔ADMIN → `204`. Demoting the last active Admin → `409`. A User calling this → `403`.
  4. A role change takes effect on the target's next request (role is read at request time, or the token is re‑validated, NFR‑032).
- **Dependencies:** US‑001, B‑08.
- **Edge cases:** a bootstrap password that breaks DR‑03 → the command fails.

---

### C11 — Responsive web frontend

#### US‑041 — Use the app on desktop and mobile
- **Area:** Frontend · **Role:** Guest, User, Admin · **Priority:** Must · **Covers:** FR‑060
- **Story:** As a user, I want the interface to work on my phone and my laptop, so that I can log music wherever I am.
- **Acceptance criteria**
  1. All pages for Must stories render without horizontal scrolling at viewport widths 360, 768, 1280 and 1920 CSS px (NFR‑050). Verified by E2E screenshots at these widths.
  2. Navigation: a top bar on ≥ 768 px; on < 768 px a bottom or hamburger navigation with Feed, Search, Log (diary), Notifications and Profile.
  3. Touch targets are at least 24×24 CSS px (NFR‑055).
  4. The pages present are: login, register, home feed, explore, search, album, artist (Should), review editor, diary, profile (with tabs), followers/following, post detail, notifications, settings, admin moderation, and not‑found/error.
- **Dependencies:** all backend stories it renders.
- **Edge cases:** long album titles or usernames wrap or truncate with a full‑text tooltip/title. Text zoom to 200 % keeps content usable (WCAG 1.4.4).

#### US‑042 — Use the app with a keyboard and assistive technology
- **Area:** Frontend / accessibility · **Role:** Guest, User, Admin · **Priority:** Must · **Covers:** FR‑061
- **Story:** As a keyboard or screen‑reader user, I want every feature to be operable and understandable, so that I can use the product on equal terms.
- **Acceptance criteria**
  1. Every interactive element is reachable and operable with Tab/Shift+Tab/Enter/Space/arrow keys, in a logical order, with a visible focus indicator (NFR‑052).
  2. A "Skip to main content" link is the first focusable element.
  3. Pages use landmarks (`header`, `nav`, `main`, `footer`), one `h1`, and headings in order. Form fields have labels, and errors are linked via `aria-describedby` (NFR‑053).
  4. Dialogs (for example "log a listen") trap focus, close with Esc, and return focus to the element that opened them.
  5. Automated axe‑core checks on the 10 key pages report **0 critical and 0 serious** violations (NFR‑051).
- **Dependencies:** US‑041.
- **Edge cases:** the star rating is implemented as a radio group or slider with an accessible name and value ("Rating: 3.5 out of 5").

#### US‑043 — See clear loading, empty and error states
- **Area:** Frontend · **Role:** Guest, User, Admin · **Priority:** Must · **Covers:** FR‑062
- **Story:** As a user, I want to know when content is loading, when there's nothing to show, and what to do when something fails, so that I'm never confused by a blank screen.
- **Acceptance criteria**
  1. If a request takes > 300 ms, a skeleton or spinner with an accessible "Loading…" label is shown (NFR‑054).
  2. Every list has an empty state with explanatory text and, where it makes sense, a call to action (for example "Search albums to start your diary").
  3. Network or 5xx errors show a message and a Retry button. Validation errors are shown inline next to their fields. `401` triggers the US‑003 AC7 flow. `403` shows "You don't have permission". `404` shows a not‑found page.
  4. `503 catalog_unavailable` shows "Music catalog temporarily unavailable — try again in a moment".
  5. Messages never expose stack traces or internal identifiers (NFR‑070).
- **Dependencies:** US‑041.
- **Edge cases:** an offline browser → a banner "You're offline", and mutating actions are disabled.

---

### C12 — Local deployment

#### US‑044 — Start the whole system with one command
- **Area:** Deployment · **Role:** Developer / examiner · **Priority:** Must · **Covers:** FR‑063
- **Story:** As an examiner, I want to start the complete application with one command, so that I can evaluate it without manual setup.
- **Acceptance criteria**
  1. *Given* Docker (Engine ≥ 24 with Compose v2) and Git are installed, *when* I run `git clone …`, `cp .env.example .env` and **one start command** (for example `docker compose up`), *then* the database, backend and frontend start, migrations run automatically, and the frontend is reachable at a documented local URL.
  2. *Given* images are already built, *then* all services report healthy within 120 s on the reference hardware (NFR‑002).
  3. *Given* `.env.example` unchanged, *then* the system starts in **offline catalog mode** with working demo data (no external accounts needed).
  4. *Given* a required variable is missing or invalid (for example a JWT secret < 32 bytes), *then* the backend exits with a clear error naming the variable (NFR‑036).
  5. No paid or cloud service is required (NFR‑003). Optional components (for example S3/MinIO, a mail catcher) are disabled by default. *(2026‑12‑03: the planned email channel uses Amazon SES and is disabled by default; no mail catcher is planned.)*
- **Dependencies:** B‑02.
- **Edge cases:** default ports already in use → ports are configurable via `.env`, and the README explains how. A restart keeps the data (named volume). A documented reset command wipes it.

#### US‑045 — Seed demo data
- **Area:** Deployment · **Role:** Developer / examiner · **Priority:** Must · **Covers:** FR‑064
- **Story:** As an examiner, I want realistic demo data, so that I can explore every feature immediately.
- **Acceptance criteria**
  1. The seed command creates: the bootstrap Admin (US‑040), ≥ 10 demo users with documented passwords, ≥ 200 albums / ≥ 100 artists from fixtures, follows, ratings, reviews, diary entries (including private ones), posts, comments, likes and notifications.
  2. Running it twice doesn't create duplicates (idempotent) and finishes in ≤ 60 s.
  3. A separate **load‑test dataset** generator creates dataset D‑1 (NFR‑010) deterministically (fixed random seed).
  4. Seeding makes no external HTTP calls.
- **Dependencies:** B‑14, all content modules.
- **Edge cases:** seeding an already used database → only missing demo records are added; user‑created data isn't touched.

#### US‑046 — Check system health
- **Area:** Deployment / operations · **Role:** Developer · **Priority:** Should · **Covers:** FR‑065
- **Story:** As a developer, I want health endpoints, so that Compose and I can see whether the system is ready.
- **Acceptance criteria**
  1. `GET /health/live` → `200` when the process is running.
  2. `GET /health/ready` → `200` with `{database: "ok", catalog_mode: "offline|live"}` when the database is reachable, and `503` otherwise. The MusicBrainz status is reported but **doesn't** make readiness fail (DR‑24).
  3. Compose health checks use these endpoints.
  4. No secrets or versions of internal dependencies are exposed beyond the application version.
- **Dependencies:** B‑02.
- **Edge cases:** —

#### US‑047 — Run quality checks locally and in CI
- **Area:** Quality · **Role:** Developer · **Priority:** Must · **Covers:** FR‑066
- **Story:** As the developer, I want one command per check and an automated CI pipeline, so that regressions are caught early and evaluation results are reproducible.
- **Acceptance criteria**
  1. Documented commands run: lint + format check, type check, backend unit + integration tests (with coverage), frontend tests, and the E2E suite (against the Compose stack).
  2. The CI workflow runs lint, type check, backend and frontend tests, and builds the images on every push and pull request, without deployment, cloud credentials or repository secrets (NFR‑026).
  3. CI fails if coverage drops below NFR‑020, if a migration from an empty database to head fails (NFR‑074), or if a module boundary is violated (NFR‑029, Should).
- **Dependencies:** B‑01, B‑03.
- **Edge cases:** CI can't reach MusicBrainz. All tests use fixtures (NFR‑027).

**Total: 47 user stories** (Must 36 · Should 8 · Could 1 · split Must/Should 2: US‑035, US‑040; v0.2). Some Should stories are deferred in the plan (`backlog.md` §5). *Update (2026-12-02):* plus US‑048 (target scope; implemented 2026‑12‑04, SES demonstration pending); US‑012 and US‑015 are mandatory for the target version.

---

## 7. Product Behaviour and Domain Rules

All rules are **proposed MVP defaults** that need approval. The proposed decisions with real alternatives are summarised as PD‑xx in §10.2.

### 7.1 Accounts and identity

| ID | Rule |
|---|---|
| DR‑01 | Username: 3–30 characters from `a–z`, `0–9` and `_`; unique case‑insensitively; stored in lower case; **immutable** after registration (PD‑02) |
| DR‑02 | Email: valid format, ≤ 254 characters, unique case‑insensitively, **private** (only the owner sees it) |
| DR‑03 | Password: 8–128 characters with at least one upper‑case letter, one lower‑case letter and one digit |
| DR‑04 | Login identifier: username **or** email |
| DR‑05 | Profile fields: display name (1–50), bio (0–300), avatar, favourites. No name/surname split, no phone number, no group |
| DR‑06 | Access token ≤ 30 min; refresh token 7 days, rotated on each use, revocable; logout revokes it. Account status and role are checked on **every** request |
| DR‑07 | Roles: `USER`, `ADMIN`. Signup always creates `USER`. There must always be ≥ 1 active `ADMIN` |

### 7.2 Catalog

| ID | Rule |
|---|---|
| DR‑20 | **Album** = a MusicBrainz release group with primary type `Album` or `EP`. Secondary types (live, compilation, soundtrack, …) are stored and displayed, and are allowed |
| DR‑21 | Diary dates must satisfy 1900‑01‑01 ≤ `listened_on` ≤ server date + 1 day |
| DR‑22 | Release dates are stored with their precision (`YYYY`, `YYYY‑MM` or `YYYY‑MM‑DD`) and displayed at that precision |
| DR‑23 | Catalog data is **read‑only** for Users and Admins in the MVP. Only the import/refresh process writes it. No manual album creation, editing or merging |
| DR‑24 | **External metadata unavailable:** (a) locally stored albums/artists keep working in full; (b) search returns local results with `external_status="unavailable"`; (c) opening an unstored MBID returns `503 catalog_unavailable` with `Retry-After`; (d) a failed refresh keeps the stale data; (e) readiness doesn't depend on MusicBrainz; (f) no partial records are written (one transaction per import) |
| DR‑25 | **Duplicates:** MBID is unique for albums, artists and genres (database constraint). Imports are upserts by MBID. Search merges local and external results by MBID. Different editions/pressings are one Album, because release groups are used rather than releases (PD‑12). Albums without an MBID can't exist in the MVP, so name‑based duplicates can't happen. If MusicBrainz merges two MBIDs, the redirect target becomes canonical. Merging two existing local rows is out of scope and documented as a known limitation |
| DR‑26 | Artwork: the Cover Art Archive release‑group front‑image URL (250/500 px) is stored and served to the browser. Images aren't re‑hosted in live mode. Missing art → a placeholder. Offline mode uses bundled thumbnails or the placeholder |
| DR‑27 | Genres come from MusicBrainz genre data and aren't created by users. At most 10 genres per album are kept (highest vote count first) |

### 7.3 Ratings, reviews and diary

| ID | Rule |
|---|---|
| DR‑10 | **One rating per user per album** (unique constraint). Re‑rating overwrites it. The rating is the user's *current* opinion |
| DR‑11 | Scale **0.5–5.0 in steps of 0.5** (10 levels; can be stored as an integer 1–10). No zero rating; "no rating" = no row |
| DR‑12 | A diary entry may carry a **rating snapshot**. **Creating** a diary entry with a rating also sets the user's current album rating to that value. **Editing or deleting** a diary entry never changes the current album rating |
| DR‑13 | Album aggregates (average to one decimal place, count, distribution) include only ratings by non‑blocked users |
| DR‑14 | **One review per user per album.** A review **can exist without a rating**. It shows the author's *current* rating if one exists. Length: 1–5000 characters |
| DR‑15 | Deleting a review doesn't delete the rating. Deleting a rating doesn't delete the review |
| DR‑16 | **Several diary entries per album are allowed**, including on the same day. An entry is a *re‑listen* if the same user has an earlier entry (by `listened_on`, then `created_at`) for that album. This is computed on read and not stored |
| DR‑17 | Diary entries have `visibility` = `public` (default) or `private` (Should). Notes: 0–1000 characters |
| DR‑18 | **Rating vs review vs diary entry.** A *rating* answers "what do I think of this album now?" (one, current, mutable). A *review* answers "what do I want to say about it?" (one per album, text). A *diary entry* answers "when did I listen to it and how did I feel then?" (many, dated, a snapshot) |

### 7.4 Posts, feed and interactions

| ID | Rule |
|---|---|
| DR‑30 | **Feed item types:** `POST`, `REVIEW`, `RATING`, `DIARY` (public entries only). The home feed includes items by followed users **and by the viewer**. The explore feed includes all non‑blocked users. Excluded: hidden content, private content, content by blocked users. Comments and likes are **not** feed items in the MVP |
| DR‑31 | **No duplicate activity.** A rating set as part of creating a review or a diary entry doesn't produce a separate `RATING` item. A standalone rating produces one `RATING` item when it's first created. Later changes update its displayed value but don't move it. If the user later writes a review for the same album, the `RATING` item is removed (the review now carries the rating). Removing the rating removes its `RATING` item |
| DR‑32 | Posts: 1–500 characters, plain text, optionally attached to **one** album. No images, mentions, hashtags or reposts |
| DR‑33 | Feed and lists are ordered by `created_at` (then `id`). Edits don't bump an item's position. Restored (un‑hidden) items return to their original position |
| DR‑34 | Feed pagination: keyset cursor, default 20, maximum 50 |
| DR‑46 | **Likeable:** posts, reviews, comments. **Commentable:** posts, reviews. Diary entries and ratings are neither, in the MVP |
| DR‑47 | One like per user per target (unique constraint). Like and unlike are idempotent. Liking your own content is allowed |
| DR‑51 | Comments: 1–1000 characters. Replies are **one level deep**. A reply to a reply attaches to the same top‑level comment. A reply must belong to the same target as its parent |
| DR‑52 | Deleting a comment that has replies leaves a "[deleted]" placeholder. Otherwise the comment is removed completely |

### 7.5 Notifications

| ID | Rule |
|---|---|
| DR‑40 | **Triggers:** `FOLLOW` (someone follows you); `LIKE` (someone likes your post, review or comment); `COMMENT` (someone comments on your post or review); `REPLY` (someone replies to your comment). **Nothing else** triggers a notification in the MVP. In particular: no notifications for ratings, diary entries, new posts by people you follow, or moderation actions (the author sees moderation banners in place) |
| DR‑41 | No self‑notifications |
| DR‑42 | **De‑duplication:** at most one notification per (recipient, actor, type, target). Repeating follow/unfollow or like/unlike doesn't create another one |
| DR‑43 | One action creates at most one notification per recipient (for example, a reply on your own review whose parent comment is also yours → one `REPLY`, not `REPLY` + `COMMENT`) |
| DR‑44 | *(v0.2)* The action that triggers a notification writes an integration event to its service's **transactional outbox** in the same transaction. The event is relayed through RabbitMQ to the Notification Service, which creates the notification idempotently (ADR‑0004) |
| DR‑45 | Notifications are deleted together with their target or actor account. Retention limit: none in the MVP |

### 7.6 Visibility, moderation and privacy

| ID | Rule |
|---|---|
| DR‑50 | **All profiles are public.** Posts, reviews, ratings, public diary entries, comments, follower/following lists and album pages are readable by Guests. Only the home feed, notifications and all writes require authentication |
| DR‑53 | **Blocked users:** can't authenticate. Their profile and content return `404` to non‑Admins, and their ratings are excluded from aggregates, until they're unblocked. Nothing is deleted |
| DR‑54 | **Hidden content:** visible only to its author (with a banner) and to Admins. It's excluded from feeds, lists, counts and search. It can be restored. Hidden content can't be liked, commented on or edited |
| DR‑55 | **Private data** = email, password hash, tokens, notifications, private diary entries, and failed‑login records. **Admins can't read private data of other users** through any API. Admin lists show only the public profile plus account status, role and creation date |
| DR‑56 | Moderation actions are recorded (actor, target, action, reason, timestamp) and readable by Admins |

### 7.7 Data lifecycle and pagination

| ID | Rule |
|---|---|
| DR‑60 | All lists are paginated. Default page size 20 (diary 30), maximum 50. Feeds and comment threads use cursors. Admin lists may use offset pagination |
| DR‑70 | *(v0.2)* Deleting an account is atomic and immediate in Identity (tombstone, tokens revoked). An `identity.user.deleted` event makes Core and Notification hide and then delete everything the user owns (batched, ≤ 60 s), recalculate the affected aggregates, and keep other users' replies under "[deleted]" placeholders |
| DR‑71 | Timestamps are stored in UTC (timezone‑aware) and displayed in the viewer's local time zone |

---

## 8. Non‑Functional Requirements

Unless the Source column says **External**, every NFR is a **proposed engineering target** set by this project. The external requirements of third parties are listed separately in §9.1.

### 8.1 Reference conditions for measurement

| Ref | Definition |
|---|---|
| **HW‑REF** | The author's development laptop. Minimum assumption: 8 CPU cores, 16 GB RAM, SSD, Docker Desktop or Docker Engine with ≥ 4 CPUs and ≥ 8 GB RAM assigned. The exact machine model, OS and Docker resources are recorded in every measurement report |
| **D‑1** (load dataset) | 1,000 users; 50,000 follow edges (mean 50 per user; 10 "power users" follow 500); 10,000 albums; 2,000 artists; 100,000 ratings; 30,000 reviews; 50,000 diary entries; 50,000 posts; 150,000 comments; 300,000 likes. Generated deterministically (US‑045 AC3), with created dates spread over 365 days |
| **LP‑1** (feed load profile) | k6 (or Locust), 25 virtual users, each logged in as a different random D‑1 user. Loop: GET home feed page 1, then up to 2 next pages via the cursor (≈ 70 % page‑1 requests), then a 1 s think time. 1 min warm‑up, 5 min measured steady state. Page size 20. Load generator on the same machine (documented as a limitation) |
| **LP‑2** (mixed CRUD) | 10 virtual users: 40 % album page, 20 % profile, 15 % rate, 10 % like, 10 % comment, 5 % post. Same timing as LP‑1 |

### 8.2 Local deployment

| ID | Description | Target / threshold | Verification | Priority |
|---|---|---|---|---|
| NFR‑001 | One‑command startup after prerequisites and configuration | From a fresh clone: ≤ 3 commands (clone, `cp .env.example .env`, start). The start step is one command | Clean‑machine walkthrough (new VM or second computer) recorded in the evaluation report | Must |
| NFR‑002 | Startup time | *(v0.2)* Images already built: all services healthy in ≤ 180 s on HW‑REF. First build: ≤ 15 min on a ≥ 50 Mbit/s connection | Timed script measuring `up` → all health checks green (median of 3 runs) | Should |
| NFR‑003 | No mandatory cloud or paid services | Every Must story passes with outbound network access to non‑local hosts blocked (offline mode) | E2E suite run with the network disabled for the Compose project | Must |
| NFR‑004 | Automatic migrations | 0 manual SQL steps. Migrations apply automatically at start (or via a one‑off service started by the same command) | Clean‑start test. CI migration test (NFR‑074) | Must |
| NFR‑005 | Seed data | An idempotent seed (US‑045) in ≤ 60 s. Documented demo credentials | Run twice in CI; assert counts are unchanged after the second run | Must |
| NFR‑006 | Setup documentation | The README covers prerequisites, setup, start/stop/reset, seed, test commands, ports, and the variables in `.env.example` (each with a comment). 100 % of variables read by the code appear in `.env.example` | A script compares settings fields with `.env.example`; reviewed during the clean‑machine walkthrough | Must |
| NFR‑007 | Infrastructure footprint | *(v0.2)* **One** Compose project with ≤ 11 long‑running containers in the default profile, no external networks, no cloud services, and only the gateway port published. *Note (2026‑12‑03):* the target‑scope email (US‑048) uses Amazon SES, an external service reached over SMTP only when the channel is enabled, so it adds no container and no published port and needs no exception from this requirement. The 2026‑12‑02 Mailpit plan would have added a twelfth container and port 8025; it is superseded. With the channel disabled (default), the default profile uses no cloud service* | `docker compose ps` count in the evaluation report | Should |
| NFR‑008 | Host portability | Runs on macOS and Linux (x86‑64 and arm64). Windows via WSL2 is documented but best‑effort | Walkthrough on ≥ 2 host OS / architecture combinations | Should |
| NFR‑009 | Optional cloud adapters | If AWS (for example S3 for avatars) is used, it's behind a configuration switch that's off by default, and the system stays fully functional without it. *Note (2026‑12‑03):* the planned SES email channel (US‑048) follows this rule: `NOTIF_EMAIL_ENABLED=false` by default, no SES endpoint or credential in default settings. Whether the SES delivery check is exempt from the NFR‑003 offline run is open question EQ‑8* | Config test: default settings contain no cloud endpoints | Could |

### 8.3 Performance

| ID | Description | Target / threshold | Verification | Priority |
|---|---|---|---|---|
| NFR‑010 | Home feed API latency | **p95 ≤ 300 ms**, p99 ≤ 800 ms, error rate < 1 %, throughput ≥ 15 req/s under LP‑1 on D‑1, HW‑REF | k6 report (p50/p95/p99, rps, errors) plus server‑side duration logs; results and scripts committed | Must |
| NFR‑011 | Explore feed latency | p95 ≤ 400 ms under LP‑1 (explore variant) on D‑1 | k6 | Should |
| NFR‑012 | Local album search | p95 ≤ 250 ms for local‑only search (offline mode), 10 VUs, D‑1 | k6 | Must |
| NFR‑013 | Common reads (album page, profile, post detail) | p95 ≤ 200 ms under LP‑2 on D‑1 | k6 | Should |
| NFR‑014 | Common writes (rate, like, comment, post, follow) | p95 ≤ 250 ms under LP‑2 on D‑1, including notification creation | k6 | Should |
| NFR‑015 | Index usage | The feed and album‑review queries use index scans (no sequential scan on tables > 10,000 rows) at D‑1 | `EXPLAIN (ANALYZE, BUFFERS)` output in the evaluation report | Should |
| NFR‑016 | Externally dependent operations | Not gated, because they depend on a third party. Measured and reported: live search and album import latency (p50/p95 over ≥ 30 manual samples), with the request budget capped at 8 s (NFR‑063) | Measurement log | Could |
| NFR‑017 | Frontend payload | Initial JavaScript ≤ 300 KB gzip. Lighthouse Performance ≥ 80 (mobile emulation, production build, local server) for the feed and album pages | Build report; Lighthouse CI or manual run | Could |

*How performance is measured:* the D‑1 generator seeds a dedicated database. The stack runs in production mode (no debug, no auto‑reload, ≥ 2 worker processes). k6 scripts run LP‑1/LP‑2. Server‑side request durations from the structured logs (NFR‑071) are compared with client‑side numbers. Each scenario is run 3 times and the median p95 is reported. Hardware, versions and Docker resources are recorded. Results are compared before and after index optimisation, which is a thesis experiment (§11.2).

### 8.4 Quality and testing

| ID | Description | Target / threshold | Verification | Priority |
|---|---|---|---|---|
| NFR‑020 | Backend test coverage | ≥ 80 % line coverage and ≥ 70 % branch coverage, excluding migrations and generated code | Coverage report in CI; the build fails below the threshold | Must |
| NFR‑021 | Critical‑module coverage | ≥ 90 % line coverage for authentication, authorization/permission guards and the feed query module | Per‑package coverage report | Should |
| NFR‑022 | Authorization tests | **Every** cell of `docs/permission-matrix.md` §2 (allowed and denied) has at least one automated API test, including IDOR attempts (another user's ID) | Test names reference matrix rows; checklist in the test report | Must |
| NFR‑023 | Realistic integration tests | *(v0.2)* Repository and API integration tests run against each service's own engine and major version (Identity: PostgreSQL 17; Core: MySQL 8.4; Notification: MongoDB 8) in containers, not SQLite or mocks | CI configuration | Must |
| NFR‑024 | End‑to‑end tests | ≥ 8 E2E flows pass in a real browser: (1) register → login → logout; (2) search → open album → rate → review; (3) log a diary entry, including a private one, and check visibility as another user; (4) post with album → appears in follower's feed; (5) like + comment → notification → mark read; (6) follow/unfollow changes the feed; (7) Admin hides a review and blocks a user → effects visible; (8) mobile‑viewport smoke test of the main pages | E2E report (for example Playwright) | Must |
| NFR‑025 | Frontend tests | ≥ 60 % line coverage of frontend source, excluding the generated API client; component tests for the rating control, feed item, forms and auth refresh logic | Coverage report | Should |
| NFR‑026 | CI compatibility | The pipeline runs on push/PR with no deployment, no cloud credentials and no repository secrets. Wall time ≤ 20 min *(v0.2)*; the E2E job may be optional on pull requests and required on `main` | CI run history | Must |
| NFR‑027 | No live external calls in tests | 0 requests to MusicBrainz or Cover Art Archive during automated tests. The adapter is tested with recorded responses. One optional, manually triggered smoke test may call the live API | A network guard in the test configuration fails tests on unexpected outbound HTTP | Must |
| NFR‑028 | Static analysis | 0 lint errors; type check passes (strict for domain/service code) | CI job | Should |
| NFR‑029 | Module boundaries | *(v0.2)* 0 violations of the declared import contracts inside each service (`implementation-plan.md` §3.4), and no service imports another service's package (only `musicbox-common` is shared) | Import‑contract checker in CI (for example import‑linter) | Should |

### 8.5 Security

| ID | Description | Target / threshold | Verification | Priority |
|---|---|---|---|---|
| NFR‑030 | Password storage | *(v0.2)* Argon2id (decided, ADR‑0002). Passwords and hashes are never returned by the API or logged | Unit test of the hasher configuration; API response schema tests; log scan in tests | Must |
| NFR‑031 | Token management | Access token ≤ 30 min; refresh token ≤ 7 days, rotated on each use, stored server‑side as a hash or identifier so it can be revoked; logout revokes it; a reused rotated token is rejected. *(v0.2)* Access tokens signed with EdDSA (Ed25519) by Identity only and verified elsewhere via JWKS; refresh tokens are opaque values stored as hashes. A maintained JWT library: PyJWT (not `python-jose`) | Integration tests for US‑003 | Must |
| NFR‑032 | Request‑time account checks | A blocked or deleted account, or a changed role, takes effect on the **next** request (0 s stale window) | Integration tests US‑003 AC6, US‑039 AC2, US‑040 AC4 | Must |
| NFR‑033 | Token type enforcement | Refresh tokens are rejected as access tokens and vice versa | Integration test | Must |
| NFR‑034 | Input validation | 100 % of request bodies and query parameters are validated server‑side against explicit schemas with length limits. Unknown fields are rejected. Request body size ≤ 1 MB (≤ 2 MB for avatar uploads) | Schema tests; fuzz‑style negative tests for each endpoint group | Must |
| NFR‑035 | Ownership checks | Every mutating endpoint checks ownership or role on the server. Object IDs are UUIDs (not guessable sequences) | Covered by NFR‑022 | Must |
| NFR‑036 | Secrets handling | No secrets in the repository or images. `.env` is git‑ignored. The application refuses to start if `JWT_SECRET` (or equivalent) is missing or < 32 bytes; there's **no hard‑coded fallback**. Debug mode is off by default | A start‑up test with missing secrets; a secret scan (for example gitleaks) in CI | Must |
| NFR‑037 | Common web vulnerabilities (OWASP Top 10:2021) | SQL injection: only parameterised ORM/queries. XSS: all user text rendered as text (no `innerHTML`, no Markdown in the MVP) plus a Content‑Security‑Policy without `unsafe-inline` scripts. CSRF: if cookies carry credentials, `SameSite=Lax/Strict` plus a CSRF token or custom‑header check. CORS: an explicit origin allowlist. Headers: `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'` | Header tests; XSS payload tests on all text fields; OWASP ZAP baseline scan against the local stack with 0 high findings | Must |
| NFR‑038 | Brute‑force protection | Login: 5 failures per identifier + IP within 15 min → `429` for 15 min. Registration: ≤ 10 per IP per hour | Integration test | Should |
| NFR‑039 | Upload safety | Allowlist JPEG/PNG/WebP checked by magic bytes; ≤ 2 MB; file names generated by the server; stored outside the web root, or served with `Content-Type` from the allowlist and `Content-Disposition` | Negative tests (oversized file, wrong type, path traversal name) | Should |
| NFR‑040 | Dependency hygiene | 0 known *high/critical* vulnerabilities in direct dependencies at each milestone release (pip‑audit / npm audit or equivalent); lockfiles committed | CI audit job report | Should |
| NFR‑041 | Log hygiene | Logs never contain passwords, tokens, password hashes or full SQL parameter dumps. Emails appear only in authentication audit events, if at all | A log‑capture test that asserts the absence of the test password and token strings | Must |
| NFR‑042 | Privacy of API responses | Public and Admin endpoints never return the fields listed as private in DR‑55 | Response schema snapshot tests | Must |
| NFR‑043 | Account enumeration | Login errors are identical for unknown user and wrong password. Registration doesn't confirm existing emails (US‑001 AC6) | Integration test | Should |

### 8.6 Usability and accessibility

| ID | Description | Target / threshold | Verification | Priority |
|---|---|---|---|---|
| NFR‑050 | Responsive layout | No horizontal scrolling and no clipped controls at 360, 768, 1280 and 1920 px widths on all pages for Must stories | E2E viewport screenshots + manual review checklist | Must |
| NFR‑051 | Accessibility conformance target | **WCAG 2.2 Level AA** for the pages in US‑041 AC4. Gate: 0 *critical* and 0 *serious* axe‑core violations on the 10 key pages (login, register, feed, explore, search, album, review editor, diary, profile, notifications). Manual checks for criteria that can't be automated: keyboard (2.1.1, 2.4.7), focus order (2.4.3), contrast in states (1.4.3, 1.4.11), reflow (1.4.10) | axe in E2E; manual audit checklist in the evaluation report | Must |
| NFR‑052 | Keyboard operability | 100 % of interactive functions are usable without a mouse; visible focus indicator ≥ 2 px; skip link; no keyboard traps | Manual keyboard walkthrough of all E2E flows | Must |
| NFR‑053 | Semantic HTML | Landmarks, one `h1` per page, ordered headings, native controls first and ARIA only where needed, labelled inputs, meaningful alt text for artwork | Lint rules (for example eslint‑plugin‑jsx‑a11y or equivalent); axe | Must |
| NFR‑054 | Loading, empty and error states | 100 % of data views implement all three states (US‑043). Loading indicator after 300 ms. Notification polling 60 s, paused when the tab is hidden | Component tests per view; checklist | Must |
| NFR‑055 | Contrast and target size | Text contrast ≥ 4.5:1 (large text ≥ 3:1), UI components ≥ 3:1, touch targets ≥ 24×24 CSS px | axe + design token review | Must |
| NFR‑056 | Browser support | The latest 2 stable versions of Chrome, Firefox, Safari and Edge | E2E on Chromium + Firefox + WebKit engines | Should |
| NFR‑057 | Usability check | Informal task‑based test with ≥ 5 participants on 5 core tasks. Target: ≥ 80 % of tasks completed without help; SUS score reported (target ≥ 68) | Usability test protocol and results in the thesis | Could |

### 8.7 Music metadata integration (our system's requirements)

These requirements implement the external obligations in §9.1.

| ID | Description | Target / threshold | Verification | Priority |
|---|---|---|---|---|
| NFR‑060 | Global outbound rate limit | ≤ 1 request/s to `musicbrainz.org/ws/2` **across all backend processes** (shared limiter, for example a database‑backed token or a single worker). Requests that can't get a slot within 3 s are answered in degraded mode (DR‑24) | Adapter test with a fake clock; a load test with 10 concurrent searches shows ≤ 1 req/s in outbound logs | Must |
| NFR‑061 | Application identification | User‑Agent `Musicbox/<version> ( <contact> )`, where the contact comes from configuration. Live mode refuses to start without a contact value | Unit test; start‑up test | Must |
| NFR‑062 | Caching and persistence | Imported albums/artists are persisted (unlimited). Metadata TTL 30 days with lazy refresh (FR‑020). External search responses cached for 24 h by normalised query. No scheduled bulk refresh | Integration tests with recorded responses; external call counter | Must |
| NFR‑063 | Timeouts and retries | Per call: connect 2 s / read 5 s timeout. On `503`, `429` or timeout: ≤ 2 retries with exponential backoff (1 s, 2 s, ±20 % jitter), honouring `Retry-After`. Total budget per user request ≤ 8 s. No retries on `4xx` (other than `429`) | Adapter tests with a fake server | Must |
| NFR‑064 | Circuit breaker | After 5 consecutive failures, external calls are skipped for 60 s (degraded mode). Then one trial request | Adapter test | Should |
| NFR‑065 | Attribution | Album, artist and search pages show "Music metadata from MusicBrainz" with a link, and link each entity to its MusicBrainz page. The About page states the data licences (CC0 core data; CC BY‑NC‑SA 3.0 supplementary data) and that cover art comes from the Cover Art Archive | E2E assertion; manual review | Must |
| NFR‑066 | Offline mode and fixtures | `CATALOG_MODE=offline` (default in `.env.example`) makes no outbound calls. Fixtures with ≥ 200 albums are versioned in the repository with source attribution | NFR‑003 and NFR‑027 tests | Must |
| NFR‑067 | Observability of external calls | Each outgoing call is logged with endpoint type, status, duration and retry count. Hourly call count available in the logs | Log inspection in tests | Should |
| NFR‑068 | Data minimisation towards MusicBrainz | Only catalog queries (search terms, MBIDs) are sent. No user identifiers or personal data | Code review checklist; adapter test asserts the request contents | Must |

### 8.8 Reliability and maintainability

| ID | Description | Target / threshold | Verification | Priority |
|---|---|---|---|---|
| NFR‑070 | Consistent error responses | 100 % of `4xx/5xx` responses use `application/problem+json` (RFC 9457) with `type`, `title`, `status`, a stable `code`, and `errors[]` for field validation. No stack traces outside debug mode | Contract tests over every endpoint's error cases | Must |
| NFR‑071 | Structured logging | JSON logs with `timestamp` (UTC ISO‑8601), `level`, `request_id`, `method`, `path`, `status`, `duration_ms`, and `user_id` when authenticated | Log‑format test | Must |
| NFR‑072 | Request correlation | An `X-Request-ID` header is accepted or generated, returned in the response, and included in logs and problem details | Integration test | Should |
| NFR‑073 | Service and module boundaries | *(v0.2)* Three services with documented responsibilities and data ownership (Identity, Musicbox Core, Notification; `architecture.md` §3). Inside each service, documented modules own their tables and expose explicit interfaces | Architecture document + NFR‑029 | Must |
| NFR‑074 | Migrations | Versioned schema migrations under version control. CI applies all migrations to an empty database and checks the models match the schema (no pending autogeneration) | CI job | Must |
| NFR‑075 | API contract | An OpenAPI 3.x document generated from code and checked into the repository; the frontend API client is generated from it; CI fails if the committed spec is out of date | CI diff check | Should |
| NFR‑076 | Health endpoints | Liveness and readiness per US‑046 | Integration test | Should |
| NFR‑077 | Reproducible environment | Dependency lockfiles for backend and frontend; Docker base images pinned to a minor version; one supported runtime version per language | Review; CI builds from lockfiles | Must |
| NFR‑078 | Documentation | README; ADRs for every major decision (≥ 6, Phase 3); ERD; C4 context/container diagrams; API docs; test and evaluation report | Document checklist at the M7 milestone | Must |
| NFR‑079 | Transactional consistency | *(v0.2)* Each use case that writes several rows **within a service** (for example review + rating + activity; like + counter + outbox event) is atomic. Changes that cross services use the transactional outbox and idempotent consumers. 0 partial writes and 0 lost events under injected failure | Integration tests with forced exceptions | Must |
| NFR‑080 | Referential integrity | *(v0.2)* Every relationship **inside a service's database** is a foreign key with an explicit `ON DELETE` rule (or, in MongoDB, a unique index where applicable). Every uniqueness rule in §7 is a database constraint. References across services are UUIDs kept consistent by events | Schema review; constraint tests | Must |
| NFR‑081 | Projection freshness *(new, v0.2)* | Identity → Core/Notification projection lag p95 ≤ 2 s; account status change effective on authentication immediately (Redis) | Timestamp difference between `occurred_at` and projection update, measured in B‑52 | Should |
| NFR‑082 | Notification delay *(new, v0.2)* | Notification visible p95 ≤ 2 s after the triggering action; delivered after recovery if Notification or RabbitMQ was down | B‑52 scenarios | Should |

**Total: 72 NFRs** (Must 44 · Should 23 · Could 4 · 1 reported only; numbered NFR‑001…NFR‑082 with gaps between groups; v0.2) plus **7 externally mandated requirements** (EXT‑001…EXT‑007).

*Clarifications (2026-12-02), targets unchanged:*

- **NFR‑032** lists block, deletion and role change. It does not list password change. As implemented, a password change revokes the other sessions' refresh tokens (US‑008 AC1) but not their access tokens, which stay valid until they expire (≤ 15 min). Immediate revocation of the other sessions is a **proposed security improvement** (author, 2026-12-02), not a decided or implemented requirement.
- **US‑009 AC1** says the avatar file is removed "in one transaction" with the tombstone. As implemented, the database transaction cannot cover the file system: the file is deleted after the commit, and a storage error can leave an orphan file. This is a deviation from the literal wording; the operation as a whole is not atomic.
- **NFR‑082** "notification visible" is ambiguous: it can mean available through `GET /notifications`, or shown in the SPA. *Proposal for discussion (author, 2026-12-02):* measure (a) the delay until the notification is available through the API and (b) the delay until it is shown in the SPA, and apply the 2 s target to (a). This is a proposed clarification, not a confirmation of the original meaning and not a result. The SPA polls the unread count every 60 s (US‑036 AC6, PD‑14), so (b) is bounded by polling. Neither delay has been measured.
- Implementation status and evidence: `documentation-reconciliation.md`.

---

## 9. External Dependencies

### 9.1 Externally mandated requirements (third‑party policies, not our targets)

Sources were checked on 2026‑10‑16: MusicBrainz API documentation, "Rate Limiting", "Data License", and Cover Art Archive API pages. **These policies can change at any time** (MusicBrainz says so explicitly), so check them again before the evaluation.

| ID | Requirement (owner) | Implemented by |
|---|---|---|
| EXT‑001 | Client applications must not exceed **1 request per second** on average per IP address. Above that, **all** requests from the IP get `503` until the rate drops. Repeated overload can lead to the IP being blocked (MusicBrainz) | NFR‑060, NFR‑062, NFR‑063 |
| EXT‑002 | Every request must send a **meaningful User‑Agent** with the application name, version and a contact URL/email. Anonymous or generic agents are throttled more aggressively (MusicBrainz) | NFR‑061 |
| EXT‑003 | **Non‑commercial** use of the web service is free. Commercial use needs a paid plan or agreement. No API key is required at present (MusicBrainz) | Project is non‑commercial (§3.2); A‑04 |
| EXT‑004 | Core data is **CC0**. Supplementary data is **CC BY‑NC‑SA 3.0**, which requires attribution, non‑commercial use and share‑alike for derived data. Which fields count as "supplementary" (for example tags/genres, ratings, annotations) must be confirmed on the MusicBrainz Database page (MusicBrainz) | NFR‑065; OQ‑08 |
| EXT‑005 | Don't schedule bulk jobs at fixed times of day, and don't **poll for changes**. Spread background calls out (MusicBrainz) | FR‑020 lazy refresh; NFR‑062 (no scheduled refresh) |
| EXT‑006 | Cover art must be fetched through `coverartarchive.org` endpoints (release‑group front: `/release-group/{mbid}/front[-250|-500|-1200]`). No rate limits are currently published. The images belong to their copyright holders and aren't covered by the MusicBrainz data licence (Cover Art Archive) | DR‑26; NFR‑065; A‑05 |
| EXT‑007 | The API may return `503` under global load, and rules may change without notice. Clients must cope with temporary unavailability (MusicBrainz) | DR‑24; NFR‑063; NFR‑064 |

### 9.2 Requirements that depend on external APIs

| Requirement | Depends on | Behaviour without the external service |
|---|---|---|
| FR‑017, FR‑018, FR‑020, US‑013 | MusicBrainz lookup | `503` for unstored MBIDs; stored data keeps working |
| FR‑022, US‑015 AC2 | MusicBrainz browse | Shows the locally known discography |
| FR‑024, US‑016 AC2–AC4 | MusicBrainz search | Local results only, with a notice |
| FR‑028 (Could) | MusicBrainz URL relationships | Links not shown |
| DR‑26, US‑017 AC1 | Cover Art Archive | Placeholder artwork |
| NFR‑016 | Both | Reported, not gated |

**Every other requirement (including all evaluation gates) can be verified in offline mode.**

---

## 10. Assumptions and Unresolved Decisions

### 10.1 Assumptions

| ID | Assumption | Impact if wrong |
|---|---|---|
| A‑01 | One developer, part‑time over ≈ 5–6 months, about 85–95 working days of implementation capacity. **Unconfirmed — the most important open input.** *(v0.2)* The estimated backlog is ≈ 88.5–117 days after the up‑front deferrals (backlog §5–6) | Re‑scope using the cut line in backlog §5 |
| A‑02 | *(v0.2, decided in ADR‑0003)* Database per service: PostgreSQL 17 (Identity), MySQL 8.4 (Core), MongoDB 8 (Notification), plus shared Redis | — |
| A‑03 | The frontend is a separate SPA that talks to the backend over REST/JSON. The framework is chosen in Phase 3 | US‑041…043 unchanged |
| A‑04 | The project stays non‑commercial and isn't deployed publicly, so MusicBrainz use is free (EXT‑003) | A commercial licence would be needed |
| A‑05 | Hot‑linking Cover Art Archive images in a local, non‑commercial demo is acceptable. Screenshots of cover art in the thesis are a fair‑use/quotation question for the university | Use placeholders in published thesis figures |
| A‑06 | All text is English. Unicode content (e.g. Polish, Japanese, Cyrillic) must be stored and displayed correctly, but the UI isn't translated | — |
| A‑07 | Demo scale is small (tens of real users). D‑1 (1,000 synthetic users) is enough for the performance evaluation | — |
| A‑08 | Changing your email isn't needed in the MVP (no email verification exists) | Add a Could story |
| A‑09 | Email verification at registration isn't required (no outbound email in the MVP) | Requires a mail catcher; affects US‑001. *Update (2026-12-02):* the target version adds outbound email for one case (US‑048, implemented 2026‑12‑04, off by default); email verification stays out of scope. *Update (2026‑12‑03):* that email goes through Amazon SES SMTP, not a mail catcher |
| A‑10 | MusicBrainz first‑release dates are imprecise, so diary dates aren't validated against them | — |
| A‑11 | "Album reviews or updates from artists" in the product concept refers to **user** reviews about artists' albums. Verified artist accounts aren't part of the MVP | Would need a new role, contradicting the 3‑role constraint |
| A‑12 | "Discover users through their musical interests" is met in the MVP by public profiles, follower lists, user search *(target scope 2026‑12‑02; implemented 2026‑12‑04)* and the explore feed. Taste‑matching is a future extension (it's a recommendation feature) | — |

### 10.2 Proposed decisions requiring approval

| ID | Decision | Proposed default | Main alternative |
|---|---|---|---|
| PD‑01 | Profile visibility | All profiles public (DR‑50) | Private accounts with follow requests (more work, out of scope) |
| PD‑02 | Username mutability | Immutable | Editable, with redirects for old URLs |
| PD‑03 | Email conflict on signup | Generic `registration_conflict` | Explicit "email taken" (better UX, enables enumeration) |
| PD‑04 | Token transport | **Decided (ADR‑0005):** access token in memory; opaque refresh token in an `HttpOnly; Secure; SameSite=Strict` cookie scoped to `/api/v1/auth`, with a custom‑header CSRF check | Both tokens in the JSON body, stored by the SPA |
| PD‑05 | Rating scale | 0.5–5.0, step 0.5 | 1–10 integers; or 1–5 whole stars |
| PD‑06 | Ratings per album | One current rating per user per album | Rating only inside diary entries |
| PD‑07 | Reviews per album | One per user per album; may be unrated | Several reviews, each tied to a diary entry (Letterboxd model) |
| PD‑08 | Diary rating vs album rating | Creating an entry with a rating sets the album rating; edits don't | Fully independent; or always in sync |
| PD‑09 | Album attachments on posts | At most one | Several albums, or artist attachments |
| PD‑10 | Feed contents | Posts, reviews, standalone ratings, public diary entries of followees + self | Exclude standalone ratings (less noise) |
| PD‑11 | Feed construction | **Decided (ADR‑0007):** an activity table written in the content transaction, read with keyset pagination (no fan‑out tables); compared experimentally | Fan‑out‑on‑write activity table |
| PD‑12 | Album identity | MusicBrainz release group (Album/EP) | MusicBrainz release (edition‑level, more duplicates) |
| PD‑13 | Catalog search strategy | **Decided (ADR‑0006):** local first + live MusicBrainz merge, with a 24 h query cache | Local only, with an explicit "search MusicBrainz" button (fewer external calls) |
| PD‑14 | Notification delivery | Polling every 60 s | Server‑Sent Events (Could, after the MVP) |
| PD‑15 | Comment deletion by content owners | Allowed (US‑035 AC2) | Only the author and Admins |
| PD‑16 | Moderation of ratings | Ratings aren't moderated individually; blocking a user excludes all their ratings | Admin can remove a rating |
| PD‑17 | Admin view of email | Not visible (DR‑55) | Visible to Admins for account support |
| PD‑18 | Password reset | Not in the MVP (Could) | Include, with a mail catcher container |

### 10.3 Open questions

| ID | Question | Owner | Blocks |
|---|---|---|---|
| OQ‑02 | ~~Backend framework~~ **Resolved (v0.2, ADR‑0002):** Django/DRF for Core, FastAPI for Identity and Notification | — | — |
| OQ‑03 | ~~Redis~~ **Resolved (v0.2, ADR‑0003/0005):** one shared Redis, partitioned by owner (auth state, Celery broker, cache, limiter) | — | — |
| OQ‑04 | Exact demo hardware (HW‑REF) for evaluation | Author | NFR‑010 baseline |
| OQ‑05 | Does the university require a specific accessibility standard or usability study format? | Supervisor | NFR‑051, NFR‑057 |
| OQ‑06 | Is password reset expected by examiners? | Supervisor | FR‑012 priority |
| OQ‑07 | Should "listen on" links (FR‑028) include Spotify URLs taken from MusicBrainz, given that Spotify *sync* is out of scope? | Author | FR‑028 |
| OQ‑08 | Exact classification of genres/tags as core or supplementary MusicBrainz data, and the consequences for share‑alike on derived data | Author (check MusicBrainz Database page) | NFR‑065 wording |
| OQ‑09 | ~~*(2026‑12‑02)* Open questions of the target‑scope features:~~ **Decided 2026‑12‑08** (all; see `planned-features.md` §1.8, §2.7, §3.8). Earlier text: EQ‑1…EQ‑5 (email; *2026‑12‑03:* EQ‑1, EQ‑3, EQ‑4 settled, EQ‑6…EQ‑10 added for SES), SQ‑1, SQ‑2 (user search), AQ‑1, AQ‑2 (artist page) | Author | `planned-features.md` |

---

## 11. Academic Evaluation and Verification

### 11.1 Verification methods

| Area | Method | Pass criterion | Evidence produced |
|---|---|---|---|
| Functional acceptance | Every Must story's acceptance criteria mapped to automated API/E2E tests, plus a manual acceptance checklist for UI‑only criteria | 100 % of Must criteria pass. Should/Could: reported | Traceability table (story → test IDs → result) |
| Automated tests and coverage | Unit, integration (real DB), API‑permission and E2E suites in CI | NFR‑020…NFR‑027 | CI logs, coverage reports, test counts per layer |
| Authorization | Permission‑matrix tests (NFR‑022) | Every matrix cell tested and passing | Matrix with test references |
| Performance | k6 LP‑1/LP‑2 on D‑1 (§8.1) | NFR‑010 (Must), NFR‑011…015 (Should) | Latency tables and percentile charts, EXPLAIN plans |
| Deployment reproducibility | Clean‑machine walkthrough by the author **and** ≥ 1 other person (for example a fellow student) using only the README | NFR‑001…006 | Timed protocol: commands, time, problems found |
| Accessibility | axe‑core in E2E + manual WCAG 2.2 AA checklist (keyboard, focus, contrast, reflow, screen reader spot‑check with VoiceOver or NVDA) | NFR‑051…055 | Audit table per page |
| Security | Automated tests (NFR‑030…043) + OWASP ZAP baseline scan of the local stack + dependency audit | 0 high findings; all Must security NFRs pass | Scan reports |
| External integration | Adapter tests with recorded fixtures; manual live smoke test; outbound‑rate log analysis | NFR‑060…068 | Logs, rate chart |
| Maintainability | Module boundary check, cyclomatic complexity (for example radon/lizard), dependency count, LOC per module, ADR completeness | NFR‑028, NFR‑029, NFR‑078 | Metrics table |
| Usability (optional) | ≤ 30‑min task‑based sessions with ≥ 5 participants, SUS questionnaire | NFR‑057 | Anonymised results |

### 11.2 Experiments sized for a local thesis

1. **Feed strategy:** p95 of the read‑time feed query with (a) no extra indexes, (b) composite indexes, and (c) optionally a fan‑out activity table, all on D‑1 and LP‑1.
2. **Scaling with follow count:** feed p95 for users following 10, 50 and 500 accounts.
3. **Catalog cache effectiveness:** external calls per 100 album page views with a cold vs warm cache (offline replay of recorded responses).
4. **Reproducibility:** setup time and number of problems hit by 2–3 people following the README.

No experiment needs real user traffic, thousands of real users, or cloud infrastructure.

### 11.3 Known limitations (to be reported)

The load generator and system run on the same machine. Synthetic data distributions are simplified. Live MusicBrainz latency isn't controllable, so it isn't gated. There's no horizontal scaling evaluation. Accessibility is audited by the developer rather than by an expert or users with disabilities (unless OQ‑05 requires that). Catalog coverage is limited to what's been imported or bundled in fixtures. Duplicate local albums can't be merged (DR‑25).

---

## 12. Traceability and Quality Checks

### 12.1 Capability coverage

| Capability | FR | US | Backlog | Covered |
|---|---|---|---|---|
| C1 Accounts and profiles | FR‑001…012 | US‑001…009 | B‑05, B‑06, B‑09, B‑10, B‑22, B‑33 | ✅ |
| C2 Following | FR‑013…016 | US‑010…012 | B‑11, B‑31, B‑33 | ✅ |
| C3 Catalog integration | FR‑017…023 | US‑013…015 | B‑12…B‑14, B‑17, B‑18, B‑34 | ✅ |
| C4 Search and album pages | FR‑024…028 | US‑016…018 | B‑15, B‑16, B‑34 | ✅ |
| C5 Ratings and reviews | FR‑029…034 | US‑019…022 | B‑19, B‑20, B‑35 | ✅ |
| C6 Listening diary | FR‑035…038 | US‑023…026 | B‑21, B‑35 | ✅ |
| C7 Posts | FR‑039…041 | US‑027…029 | B‑23, B‑36 | ✅ |
| C8 Unified feed | FR‑042…045 | US‑030, US‑031 | B‑27, B‑28, B‑36 | ✅ |
| C9 Likes and comments | FR‑046…050 | US‑032…035 | B‑24, B‑25, B‑36 | ✅ |
| C10 Notifications | FR‑051…054 (FR‑083 target scope) | US‑036, US‑037, US‑048 | B‑29, B‑30, B‑37, B‑53 | ✅ (FR‑083: implemented and tested with a fake sender and an SMTP stub; real SES demonstration pending) |
| Moderation / roles | FR‑055…059 | US‑038…040 | B‑07, B‑08, B‑26, B‑38 | ✅ |
| C11 Responsive frontend | FR‑060…062 | US‑041…043 | B‑32…B‑39 | ✅ |
| C12 Local deployment | FR‑063…066 | US‑044…047 | B‑01…B‑04, B‑40 | ✅ |

### 12.2 Quality check results

| # | Check | Result |
|---|---|---|
| 1 | All 12 MVP capabilities covered | ✅ §12.1 |
| 2 | Every important FR has acceptance criteria | ✅ Every FR maps to ≥ 1 story with Given/When/Then criteria, except FR‑012 (Could, deliberately deferred) |
| 3 | Consistency between requirements, permissions and backlog | ✅ Permission‑matrix rows reference the stories; backlog items reference the stories |
| 4 | NFRs measurable | ✅ Every NFR has a numeric or binary threshold and a verification method |
| 5 | Excluded features not accidentally included | ✅ §3.2. Outbound "listen on" links (FR‑028, Could) are links only, with no streaming or sync |
| 6 | External‑API‑dependent requirements identified | ✅ §9.2 |
| 7 | Unresolved decisions marked | ✅ §10.2 (PD‑01…18), §10.3 (OQ‑02…08) |
| 8 | Scope realistic | ⚠️ *(v0.2)* With the microservice architecture and up‑front deferrals: ≈ 88.5–117 days against ≈ 85–95 days capacity (A‑01, unconfirmed). Fits only near the lower estimates; end‑of‑M1 checkpoint and fallback in backlog §4 and ADR‑0001 §6 |
