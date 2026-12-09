# Musicbox 2.0 — Role and Permission Matrix (MVP)

| Item | Value |
|---|---|
| Version / status | 0.2 — Draft. v0.1 Phase 2 baseline; **v0.2 (2026‑10‑18): §7 added (which service enforces which rows), M02 split between Identity and Core.** No permission was changed |
| Related | `docs/requirements.md` (DR‑50…DR‑56, NFR‑022, NFR‑032, NFR‑035, NFR‑042), `docs/backlog.md` (B‑07, B‑26) |
| Verification | NFR‑022: every cell in §2 has at least one automated API test (allowed **and** denied cases). Test names reference the row ID (for example `test_P05_user_cannot_edit_other_review`) |

---

## 1. Roles

| Role | Definition | Notes |
|---|---|---|
| **Guest** | No valid access token | Can read public content only |
| **User** | Authenticated, not blocked, role `USER` | Full rights over **own** resources; social interaction with others' visible content |
| **Admin** | Authenticated, not blocked, role `ADMIN` | Everything a User can do on **own** resources, plus moderation and user management. **No** extra rights over other users' private data or content editing |

There are no other roles (no moderator role, no group scoping). *Owner* is a relationship, not a role (§3).

**Blocked accounts** act as nothing at all. Every request with their token gets `401`/`403` (FR‑005), and their public footprint is hidden from non‑Admins (DR‑53).

---

## 2. Permission Matrix

Legend: ✅ allowed · ❌ denied (status code in brackets) · **Own** = the caller owns the resource · **Other** = someone else owns it · "visible" = not hidden, not private, author not blocked (DR‑53/54).

### 2.1 Profiles and accounts

| Row | Action | Guest | User — own | User — other | Admin — own | Admin — other | Stories |
|---|---|---|---|---|---|---|---|
| P01 | View a public profile (non‑blocked user) | ✅ | ✅ | ✅ | ✅ | ✅ | US‑004 |
| P02 | View a blocked user's profile | ❌ (404) | — | ❌ (404) | — | ✅ (marked "Blocked") | US‑004, US‑039 |
| P03 | View email address | ❌ | ✅ | ❌ (field absent) | ✅ | ❌ (field absent, PD‑17) | DR‑55 |
| P04 | Edit display name, bio (favourites deferred) | ❌ (401) | ✅ | ❌ (no endpoint) | ✅ | ❌ (no endpoint) | US‑005, US‑007 |
| P05 | Upload/remove avatar | ❌ (401) | ✅ | ❌ (no endpoint) | ✅ | ❌ (no endpoint) | US‑006 |
| P06 | Change password | ❌ (401) | ✅ | ❌ | ✅ | ❌ (Admins can't set others' passwords) | US‑008 |
| P07 | Delete account | ❌ (401) | ✅ (password confirmation) | ❌ | ✅ unless last active Admin (409) | ❌ (no Admin deletion in the MVP) | US‑009 |
| P08 | Register | ✅ | — | — | — | — | US‑001 |
| P09 | Log in / refresh / log out | ✅ log in · refresh with a valid refresh token | ✅ | — | ✅ | — | US‑002, US‑003 |

### 2.2 Catalog and search

| Row | Action | Guest | User | Admin | Stories |
|---|---|---|---|---|---|
| C01 | Search albums (local + external) | ✅ | ✅ | ✅ | US‑016 |
| C02 | View album / artist pages | ✅ | ✅ | ✅ | US‑015, US‑017 |
| C03 | Trigger import of an unstored album by opening it | ✅ (rate‑limited globally, NFR‑060) | ✅ | ✅ | US‑013 |
| C04 | Create, edit, merge or delete catalog records | ❌ | ❌ (403) | ❌ (403, DR‑23) | — |
| C05 | Search users | ✅ | ✅ | ✅ (also finds blocked users) | US‑012 |
| C06 | Browse popular albums | ✅ | ✅ | ✅ | — |

### 2.3 Personal content: ratings, reviews, diary entries, posts

| Row | Action | Guest | User — own | User — other's | Admin — own | Admin — other's | Stories |
|---|---|---|---|---|---|---|---|
| R01 | Read visible ratings, reviews, posts | ✅ | ✅ | ✅ | ✅ | ✅ | US‑022, US‑029 |
| R02 | Read public diary entries | ✅ | ✅ | ✅ | ✅ | ✅ | US‑024 |
| R03 | Read **private** diary entries | ❌ (404) | ✅ | ❌ (404) | ✅ | ❌ (404, DR‑55) | US‑026 |
| R04 | Read **hidden** content | ❌ (404) | ✅ with banner | ❌ (404) | ✅ | ✅ with moderation details | US‑038 |
| R05 | Create rating / review / diary entry / post | ❌ (401) | ✅ | — | ✅ | — | US‑019, US‑020, US‑023, US‑027 |
| R06 | Edit own rating / review / diary entry / post | ❌ (401) | ✅ (hidden content: ❌ 409, except deleting it) | ❌ (403; 404 if private) | ✅ | ❌ (403) | US‑019, US‑021, US‑025, US‑028 |
| R07 | Delete rating / review / diary entry / post | ❌ (401) | ✅ | ❌ (403; 404 if private) | ✅ | ❌ (403; Admins **hide**, they don't delete) | as R06 |
| R08 | Set diary entry visibility | ❌ (401) | ✅ | ❌ (403/404) | ✅ | ❌ | US‑026 |

### 2.4 Social interactions

Current implemented scope excludes replies and parent-content-owner comment deletion, per the backlog. These are not implicitly authorized by older product proposals.

| Row | Action | Guest | User | Admin | Ownership condition | Stories |
|---|---|---|---|---|---|---|
| S01 | Follow / unfollow a user | ❌ (401) | ✅ | ✅ | Target ≠ self (422); target not blocked (404) | US‑010 |
| S02 | View followers / following lists | ✅ | ✅ | ✅ | Blocked users filtered out for non‑Admins | US‑011 |
| S03 | Like / unlike a post, review or comment | ❌ (401) | ✅ | ✅ | Target visible (404 otherwise); own content allowed | US‑032 |
| S04 | Comment on a post or review (replies deferred) | ❌ (401) | ✅ | ✅ | Target visible | US‑033, US‑034 |
| S05 | Edit a comment | ❌ (401) | ✅ own only (403 otherwise) | ✅ own only (403 otherwise) | Author only | US‑035 |
| S06 | Delete a comment | ❌ (401) | ✅ own only; ❌ otherwise (403) | same as User | Comment author only; content-owner deletion deferred | US‑035 AC1 |
| S07 | Read comments and like counts | ✅ | ✅ | ✅ | Target visible | US‑029 |

### 2.5 Feed and notifications

| Row | Action | Guest | User | Admin | Stories |
|---|---|---|---|---|---|
| F01 | Home feed (followed accounts + self) | ❌ (401) | ✅ | ✅ (same rules as User; hidden content isn't mixed into the feed) | US‑030 |
| F02 | Explore feed | ✅ | ✅ | ✅ | US‑031 |
| N01 | List own notifications, unread count | ❌ (401) | ✅ | ✅ | US‑036, US‑037 |
| N02 | Mark own notifications as read | ❌ (401) | ✅ | ✅ | US‑037 |
| N03 | Read or modify **another user's** notifications | ❌ | ❌ (404) | ❌ (404, DR‑55) | US‑036 |
| N04 | Read or change **own** email preferences (new‑follower email; *2026‑12‑09*). No path addresses another user's setting, for Admins either (DR‑55) | ❌ (401) | ✅ own | ✅ own | US‑048 AC9 |

*Target scope note (2026-12-02; implemented 2026-12-04):* rows C02 (artist pages) and C05 (user search) are mandatory for the target version. Both endpoints exist since 2026‑12‑04 and are tested: C02 artist page by `services/core/tests/api/test_artists.py` (`test_c02_…`, `test_us015_…`), C05 by `services/core/tests/api/test_user_search.py` (`test_c05_…`, `test_c05_p02_…`, `test_p03_…`). C06 also covers `sort=top_rated` (`test_discover.py`). Search follows P01/P02: deleted accounts are never returned, blocked ones only to Admins. The new‑follower email (US‑048, implemented 2026‑12‑04, disabled by default) adds no permission row: it has no public endpoint, is sent only to the followed user's own address, and no API exposes that address (P03, DR‑55). See `planned-features.md`. *2026‑12‑03:* with Amazon SES, it is sent only when that address is on the configured allow‑list (one demo address in the SES sandbox); other users' emails are skipped, never redirected.

### 2.6 Moderation and user management

| Row | Action | Guest | User | Admin | Constraints | Stories |
|---|---|---|---|---|---|---|
| M01 | Hide / restore a post, review, comment or public diary entry | ❌ (401) | ❌ (403) | ✅ | A reason is required; private diary entries → 404; state conflicts → 409 | US‑038 |
| M02 | View the moderation log | ❌ (401) | ❌ (403) | ✅ | *(v0.2)* Two logs: user actions (Identity), content actions (Core); the admin UI shows both | DR‑56 |
| M03 | List and filter user accounts | ❌ (401) | ❌ (403) | ✅ | Response excludes private data (DR‑55) | US‑039 |
| M04 | Block / unblock a user | ❌ (401) | ❌ (403) | ✅ | Not self (409); not the last active Admin (409) | US‑039 |
| M05 | Change role USER ↔ ADMIN | ❌ | ❌ | Deferred (no API) | Keep at least one active Admin | US‑040 |
| M06 | Edit another user's content or profile | ❌ | ❌ | ❌ (403) | Admins can't impersonate or edit others | — |
| M07 | Delete another user's account | ❌ | ❌ | ❌ (not in MVP) | Blocking is the moderation tool | — |
| M08 | Read another user's private data (email, private diary, notifications, tokens, password hash) | ❌ | ❌ | ❌ | No API exists for this | DR‑55 |
| M09 | Bootstrap the first Admin | — | — | — | Only through the CLI/seed command with environment configuration (no HTTP endpoint) | US‑040 |

---

## 3. Resource Ownership Rules

| Resource | Owner | Owner can | Others can (if visible) | Admin can (not owner) |
|---|---|---|---|---|
| Account / profile | The account holder | Read all own fields; edit profile fields; change password; delete | Read the public profile | Read the public profile + status; block/unblock (role changes deferred) |
| Rating | Rater | Set, change, remove | See value and author | Nothing extra (PD‑16) |
| Review | Author | Create (1 per album), edit, delete | Read, like, comment | Hide / restore |
| Diary entry | Author | Create, edit, delete, set visibility | Read if public | Hide / restore **public** entries only |
| Post | Author | Create, edit, delete | Read, like, comment | Hide / restore |
| Comment | Comment author | Edit, delete | Read, like (replies deferred) | Hide / restore |
| Comment on **my** post/review | Comment author (still) | — | — | — |
| ↳ Post/review author's extra right | — | **Delete** (not edit) comments on their own post/review (PD‑15) | — | — |
| Like | Liker | Remove | See counts (not a list of likers in the MVP) | Nothing |
| Follow edge | Follower | Remove (unfollow) | See it in the lists | Nothing |
| Notification | Recipient | Read, mark as read | Nothing | Nothing |
| Catalog record (album, artist, genre) | System | — | Read | Read only (DR‑23) |

Rules:

1. **Ownership is decided on the server** from the authenticated user's ID and the stored `author_id`/`user_id`. A client‑supplied owner field is never trusted. Unknown fields are rejected (NFR‑034).
2. **"Own" endpoints use `/me`.** Profile, password, account and notification endpoints have no user‑ID path parameter, so they can't be pointed at another account.
3. **Admin privileges are additive only for moderation and user management.** An Admin acting on their *own* content follows the User rules exactly.
4. **Role and status are evaluated per request**, never only at token issue time (NFR‑032).

---

## 4. Admin Capabilities and Limits

**Implemented scope:** role changes, favourites and replies remain deferred even where the historical ownership/design discussion below mentions them. Private diary entries and other users' notifications remain private to their owner, including against Admin access.

**Admins can:** hide and restore user‑generated content (posts, reviews, comments, public diary entries) with a reason; view hidden content and the moderation log; list and filter accounts; block and unblock accounts; promote/demote is deferred; use the application as a regular user.

**Admins can't:**

- read emails, password hashes, tokens, private diary entries or other users' notifications (DR‑55);
- edit any other user's content or profile;
- delete other users' content or accounts (moderation is reversible: hide or block);
- create, edit or merge catalog data (DR‑23);
- impersonate users;
- block themselves, or block or demote the last active Admin.

Reason: administrative power is limited to what moderation needs (least privilege). Privacy‑sensitive data stays visible only to its owner.

---

## 5. Authorization Edge Cases

| ID | Situation | Expected behaviour |
|---|---|---|
| AZ‑01 | A User requests another user's **private** diary entry by ID | `404`, not `403`, so the entry's existence isn't revealed |
| AZ‑02 | A non‑author requests **hidden** content by ID | `404`. The author gets `200` with `hidden=true` and the reason. An Admin gets `200` with moderation details |
| AZ‑03 | A User edits a review they own that an Admin hid | `409 content_hidden`. Deleting it is allowed |
| AZ‑04 | A request uses an access token issued before the account was blocked | `401`/`403` on that request (no stale window, NFR‑032) |
| AZ‑05 | A request uses an access token issued before a role change (ADMIN → USER) | Admin endpoints return `403` immediately. *Not testable yet: role change is deferred (B‑26)* |
| AZ‑06 | A **refresh** token is sent as a Bearer access token | `401` (NFR‑033) |
| AZ‑07 | A User sends `author_id`, `user_id`, `role` or `is_blocked` in a body | `422 unknown_field`. Never applied |
| AZ‑08 | A User likes, comments on or replies to content that becomes hidden between page load and submit | `404`; the UI shows "This content is no longer available" |
| AZ‑09 | A post/review author tries to **edit** someone else's comment on their post | `403` (they may only delete it). *Content‑owner deletion (US‑035 AC2) is deferred; as implemented only the comment's author may delete it* |
| AZ‑10 | An Admin tries to hide a **private** diary entry | `404` (Admins can't see it) |
| AZ‑11 | An Admin blocks themselves | `409 cannot_block_self` |
| AZ‑12 | The only Admin deletes their account, demotes themselves, or is blocked or demoted | `409 last_admin` |
| AZ‑13 | A User follows themselves | `422 self_follow` |
| AZ‑14 | A User follows a blocked user | `404` |
| AZ‑15 | A Guest triggers many external album imports | Allowed, but the global MusicBrainz limiter applies (NFR‑060) and degraded responses are returned when the limiter is saturated. *Should:* a per‑IP limit on import requests (10/min) |
| AZ‑16 | A User manipulates a feed cursor to reach other users' private items | The cursor only encodes a position (timestamp + id). Visibility filters are always applied on the server, so private items are never returned |
| AZ‑17 | A User marks another user's notification as read | `404` (scoped to the recipient) |
| AZ‑18 | A blocked user's comments on a visible post | Hidden from non‑Admins. Their reply placeholders aren't shown. The comment count excludes them |
| AZ‑19 | A deleted account's comment with replies | "[deleted]" placeholder; the replies stay visible (DR‑52) |
| AZ‑20 | Concurrent requests: two Admins demote each other while they're the last two Admins | The check runs inside a transaction with row locking, so at least one active Admin always remains |

---

## 6. Status Code Conventions for Authorization

| Condition | Code |
|---|---|
| No token, or invalid/expired token | `401` |
| Valid token, account blocked | `403 account_blocked` (on login) / `401` (on other requests, which forces re‑login) |
| Authenticated, action not allowed on a visible resource | `403` |
| Resource doesn't exist, or the caller may not know it exists (private, hidden, or blocked owner) | `404` |
| Action conflicts with resource state (hidden, last admin, already hidden) | `409` |

All error bodies follow RFC 9457 problem details with a stable `code` (NFR‑070).

---

## 7. Enforcement Location *(v0.2)*

Every service verifies the access token and the Redis auth state itself (`architecture.md` §5). The resource rules are enforced by the service that owns the data:

| Rows | Enforced by | Mechanism |
|---|---|---|
| P03 (own email), P04 (display name, bio), P05, P06, P07, P08, P09, M03, M04, M05, M09, user part of M02 | **Identity** | Endpoints under `/api/v1/account` operate only on the token subject; admin endpoints require `users:*` permissions |
| P01, P02 (public profile from the Core projection), P04 (favourites deferred), C01–C06, R01–R08, S01–S07, F01, F02, M01, content part of M02, M06, M07 | **Musicbox Core** | Policies in each app's `policies.py` + visibility filters in `selectors.py` |
| N01–N04 | **Notification** | Every query is scoped to `recipient_id = token subject`; email preferences to `_id = token subject` |
| M08 | All services | No endpoint exposes private data of other users |

The tests for each row run against the enforcing service (NFR‑022). The cross‑service effects (for example AZ‑04 blocked token, AZ‑18 blocked user's comments) are also covered by the B‑52 scenarios.
