# Musicbox 2.0 — API Design: REST Endpoints and Event Contracts

| Item | Value |
|---|---|
| Status | 0.3 — Backend implementation through M5. `contracts/openapi/*.json` and `contracts/events/` describe the executable contracts; the deferred list below is not implemented API surface. *Update 2026‑12‑04:* the target‑scope contracts formerly proposed in §7 (user search, artist detail, top‑rated ranking, the private contact event and the email rule) are implemented and moved into §4.2, §6.2–§6.5; §7 now only records what changed against the proposal. See `backend-handoff.md` for integration and rollout limits |
| Related | `architecture.md` §4 (routing, communication), `database-design.md` (stored shapes), ADR‑0004, ADR‑0005; authorization rules in `permission-matrix.md` (row IDs in the "Auth" column) |

---

## 1. Conventions

- **Base path:** `/api/v1`, served through the gateway at `http://localhost:8080`. The gateway routes by prefix (`architecture.md` §4.1). In dev mode each service also serves its OpenAPI document on its own internal port (`/openapi.json`); the generated files are committed under `contracts/openapi/`.
- **Format:** JSON (UTF‑8). Field names in `snake_case`. Timestamps are ISO‑8601 UTC (`2026-10-18T12:00:00.123Z`). IDs are UUIDv7 strings. Diary dates are `YYYY-MM-DD`.
- **Auth:** `Authorization: Bearer <access_token>`. Refresh token in the cookie `musicbox_rt` (`Path=/api/v1/auth`). Refresh and logout require the header `X-CSRF: 1`.
- **Ratings on the wire:** a decimal number `0.5`…`5.0` in steps of 0.5. Stored internally as an integer 1–10.
- **Idempotent relationship endpoints** use `PUT` (create) / `DELETE` (remove) on a sub‑resource and return `204` in both the "changed" and "unchanged" cases (follow, like).
- **Unknown fields** in a request body → `422 unknown_field`.
- **Request ID:** `X-Request-ID` is echoed in every response and in problem details.

## 2. Pagination envelopes

| Kind | Used by | Request | Response |
|---|---|---|---|
| Cursor | feeds, lists of reviews/posts/diary/followers, comments, notifications | `?limit=20&cursor=<opaque>` (limit 1–50; diary default 30) | `{"items": [...], "next_cursor": "…" \| null}` |
| Offset | admin lists, search | `?page=1&size=20` (size ≤ 50) | `{"items": [...], "page": 1, "size": 20, "total": 123}` |

## 3. Error format (RFC 9457)

```json
{
  "type": "https://musicbox.local/problems/validation",
  "title": "Validation failed",
  "status": 422,
  "code": "validation_error",
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/posts",
  "request_id": "01J…",
  "errors": [{"field": "body", "code": "too_long", "message": "Maximum 500 characters."}]
}
```

Stable `code` values (shared catalogue): `validation_error`, `unknown_field`, `invalid_credentials`, `account_blocked`, `token_invalid`, `token_expired`, `forbidden`, `not_found`, `username_taken`, `registration_conflict`, `review_exists`, `content_hidden`, `already_hidden`, `not_hidden`, `self_follow`, `last_admin`, `cannot_block_self`, `invalid_current_password`, `file_too_large`, `unsupported_media_type`, `unsupported_release_type`, `unknown_album`, `unknown_artist`, `catalog_unavailable`, `rate_limited`, `internal_error`.

---

## 4. REST endpoints

The "Auth" column gives the minimum role and the permission‑matrix row (G = Guest, U = User, A = Admin). "Owner" means the resource policy is checked as well.

**Deferred, not exposed:** genre browsing, favourites, role changes, comment replies and the live‑mode artist discography browse. *Update (2026‑12‑04):* user search (`GET /users`) and artist detail (`GET /artists/{id}`) are implemented (§4.2). Comments currently accept `{body}` only, and only their author can delete them; being the parent post/review owner does not grant deletion.

### 4.1 Identity Service

| Method | Path | Auth | Request | Success | Main errors | Story |
|---|---|---|---|---|---|---|
| POST | `/auth/register` | G (P08) | `{username, email, display_name, password}` | `201 {user, access_token, expires_in}` + refresh cookie | 409 `username_taken`/`registration_conflict`, 422, 429 | US‑001 |
| POST | `/auth/login` | G (P09) | `{identifier, password}` | `200 {user, access_token, expires_in}` + cookie | 401 `invalid_credentials`, 403 `account_blocked`, 429 | US‑002 |
| POST | `/auth/refresh` | cookie (P09) | — | `200 {access_token, expires_in}` + rotated cookie | 401 `token_invalid` | US‑003 |
| POST | `/auth/logout` | U (P09) | — | `204` + cleared cookie | — (idempotent) | US‑003 |
| GET | `/account` | U (P03) | — | `200 {id, username, email, display_name, bio, avatar_url, role, created_at}` | 401 | US‑004 AC5 |
| PATCH | `/account` | U (P04) | `{display_name?, bio?}` | `200 account` | 422 | US‑005 |
| PUT | `/account/avatar` | U (P05) | `multipart/form-data file` (JPEG/PNG/WebP by magic bytes, ≤ 2 MB; the gateway accepts bodies up to 3 MB for multipart overhead) | `200 {avatar_url}` | 413 `file_too_large`, 422 `unsupported_media_type` | US‑006 |
| DELETE | `/account/avatar` | U (P05) | — | `204` | — | US‑006 |
| POST | `/account/password` | U (P06) | `{current_password, new_password}` | `204`. Revokes every refresh family except the caller's; other sessions' access tokens are not revoked and work until they expire (≤ 15 min); immediate revocation is a proposed improvement | 403 `invalid_current_password`, 422, 429 | US‑008 |
| DELETE | `/account` | U (P07) | `{password}` | `204` | 403, 409 `last_admin` | US‑009 |
| GET | `/admin/users` | A (M03) | `?username=&role=&status=&sort=created_at\|username&page=&size=` | `200 offset page of {id, username, display_name, role, status, created_at}` | 403 | US‑039 |
| POST | `/admin/users/{id}/block` | A (M04) | `{reason}` | `204` | 409 `cannot_block_self`/`last_admin` | US‑039 |
| POST | `/admin/users/{id}/unblock` | A (M04) | — | `204` (also when already active) | 404 if missing/deleted | US‑039 |
| GET | `/admin/users/moderation-log` | A (M02) | cursor | `200 page` | — | DR‑56 |
| GET | `/health/live`, `/health/ready` | — | — | `200` / `503` | — | US‑046 |
| GET | `/.well-known/jwks.json` | internal only | — | `200 JWKS` | — | ADR‑0005 |

### 4.2 Musicbox Core Service

**Profiles and social**

| Method | Path | Auth | Request / query | Success | Story |
|---|---|---|---|---|---|
| GET | `/users` | G (C05) | `q` (required, 2–50 characters after trimming; prefix of username or display name, case‑insensitive, `%` and `_` literal), `page` ≥ 1 (default 1), `size` 1–20 (default 20, US‑012 AC1) | `200 {items[{user_id, username, display_name, avatar_url, status}], page, size, total}`. Order: exact username, then username prefix, then display‑name prefix, each by `username`. Deleted users never; blocked users only for Admins (`status: "blocked"`). No email, bio, role or diary | US‑012 |
| GET | `/users/{username}` | G (P01/P02) | — | `200 {user_id, username, display_name, bio, avatar_url, joined_at, counts{ratings, reviews, diary_entries, posts, followers, following}, favourites{albums[], artists[]}, viewer{is_self, follows}}` | US‑004 |
| GET | `/users/{username}/followers`, `/following` | G (S02) | cursor | `200 page of {user, viewer_follows}` | US‑011 |
| PUT / DELETE | `/users/{username}/follow` | U (S01) | — | `204` | US‑010 |
| GET | `/users/{username}/reviews`, `/ratings`, `/posts` | G (R01) | cursor | `200 page` | US‑004 |
| GET | `/users/{username}/diary` | G (R02/R03) | cursor, `year?` | `200 page` (private entries only for the owner) | US‑024 |

> `/users/search` is deliberately not a path: `search` is a valid username. `GET /users` returns `422 validation_error` for a missing, too short or too long `q` and for a bad `page` or `size`.

> `bio` in the Core profile response comes from the Core projection, which `identity.user.profile_updated` keeps up to date, so the profile page needs no call to Identity.

**Catalog**

| Method | Path | Auth | Request / query | Success | Story |
|---|---|---|---|---|---|
| GET | `/albums` | G (C01) | `q` (2–100), page | `200 {items[{id\|null, mbid, title, artist_credit, year, type, cover_url, imported}], page, size, external_status: "ok"\|"cached"\|"unavailable"\|"offline"}` | US‑016 |
| GET | `/discover/albums` | G (C06) | `sort=popular\|top_rated` (default `popular`; any other value, including a different case, → 422), page, size | `200 {items[{id, mbid, title, artist_credit, year, type, cover_url, average\|null, rating_count}], page, size, total, attribution}`. `popular`: rated albums first, by rating count, then average, then id; then unrated albums by newest release date, then id. `top_rated` (*2026‑12‑04*): rated albums only, by unrounded average (`rating_sum / rating_count`) descending, then rating count descending, then id descending; `total` counts rated albums. Both use the visibility‑aware `album_rating_stats` (DR‑13). Simple average without a vote threshold, so one 5‑star rating can rank above many ratings averaging 4.9 | — |
| GET | `/albums/mbid/{mbid}` | G (C03) | — | `200 album` (imports if needed) | 404, 422 `unsupported_release_type`, 503 `catalog_unavailable` + `Retry-After` · US‑013 |
| GET | `/albums/{id}` | G (C02) | — | `200 {id, mbid, title, artists[{id, name, join_phrase}], type, secondary_types, release_date, release_date_precision, genres[], cover_url, stats{average, count, distribution[10]}, recent_reviews[≤5], viewer{rating, review_id, diary_count}, source{name:"MusicBrainz", url}}` | US‑017 |
| GET | `/artists/{id}` | G (C02) | — | `200 {id, mbid, name, sort_name, type, country, disambiguation, albums[{id, mbid, title, artist_credit, type, release_date, release_date_precision, year, cover_url, average\|null, rating_count}], albums_truncated, source{name:"MusicBrainz", url:"https://musicbrainz.org/artist/{mbid}"}, attribution}`. Stored Albums and EPs credited to the artist, oldest first, unknown dates last, then title, then id; at most 100 (`albums_truncated`). No outbound request in offline or live mode | 404 `not_found` for an unknown or malformed id (as `/albums/{id}`) · US‑015 AC1, AC3, AC4 |
| GET | `/albums/{id}/reviews` | G (R01) | cursor, `sort=recent\|popular` | `200 page` | US‑022 |

**Ratings, reviews, diary**

| Method | Path | Auth | Request | Success | Errors | Story |
|---|---|---|---|---|---|---|
| PUT | `/albums/{id}/rating` | U (R05/R06) | `{value}` | `200 {value, album_stats}` | 422, 404 | US‑019 |
| DELETE | `/albums/{id}/rating` | U owner (R07) | — | `204` | — | US‑019 |
| POST | `/albums/{id}/reviews` | U (R05) | `{body, rating?}` | `201 review` | 409 `review_exists`, 422 | US‑020 |
| GET | `/reviews/{id}` | G (R01/R04) | — | `200 review` | 404 | US‑022 |
| PATCH | `/reviews/{id}` | U owner (R06) | `{body}` | `200 review` | 403, 409 `content_hidden` | US‑021 |
| DELETE | `/reviews/{id}` | U owner (R07) | — | `204` | 403 | US‑021 |
| POST | `/diary-entries` | U (R05) | `{album_id, listened_on?, rating?, note?, visibility?}` | `201 entry` | 422 | US‑023 |
| GET / PATCH / DELETE | `/diary-entries/{id}` | owner or public (R02/R03/R06/R07/R08) | `{listened_on?, rating?, note?, visibility?}` | `200` / `204` | 403/404 | US‑025, US‑026 |

**Posts, comments, likes**

| Method | Path | Auth | Request | Success | Story |
|---|---|---|---|---|---|
| POST | `/posts` | U (R05) | `{body, album_id?}` | `201 post` | US‑027 |
| GET / PATCH / DELETE | `/posts/{id}` | G read; owner edit/delete (R06/R07) | `{body?, album_id?}` | `200`/`204` | US‑028, US‑029 |
| GET | `/posts/{id}/comments`, `/reviews/{id}/comments` | G (S07) | cursor (oldest first; replies deferred) | `200 page` | US‑029 |
| POST | `/posts/{id}/comments`, `/reviews/{id}/comments` | U (S04) | `{body}` | `201 comment` | US‑033 |
| PATCH | `/comments/{id}` | author (S05) | `{body}` | `200` | US‑035 |
| DELETE | `/comments/{id}` | author (S06) | — | `204` | US‑035 |
| PUT / DELETE | `/posts/{id}/like`, `/reviews/{id}/like`, `/comments/{id}/like` | U (S03) | — | `204` | US‑032 |

**Feed and moderation**

| Method | Path | Auth | Request | Success | Story |
|---|---|---|---|---|---|
| GET | `/feed` | U (F01) | cursor, `limit` | `200 {items[FeedItem], next_cursor}` | US‑030 |
| GET | `/feed/explore` | G (F02) | cursor, `type?` | `200` | US‑031 (Must) |
| POST | `/admin/moderation/{type}/{id}/hide` | A (M01) | `{reason}` (type ∈ posts, reviews, comments, diary-entries) | `204` | US‑038 |
| POST | `/admin/moderation/{type}/{id}/restore` | A (M01) | — | `204` | US‑038 |
| GET | `/admin/moderation/log` | A (M02) | cursor | `200 page` | DR‑56 |
| GET | `/health/live`, `/health/ready` | — | — | `200 {database, redis, catalog_mode, musicbrainz:"ok|degraded|off"}` | US‑046 |

**FeedItem shape** (FR‑044):

```json
{
  "id": "01J…", "verb": "REVIEW", "created_at": "…",
  "actor": {"user_id": "…", "username": "ann", "display_name": "Ann", "avatar_url": "/media/avatars/…"},
  "album": {"id": "…", "title": "…", "artist_credit": "…", "cover_url": "…", "year": 1997},
  "rating": 4.5,
  "object": {"type": "review", "id": "…", "excerpt": "…", "edited": false},
  "like_count": 3, "comment_count": 1, "liked_by_me": false
}
```

### 4.3 Notification Service

| Method | Path | Auth | Request | Success | Story |
|---|---|---|---|---|---|
| GET | `/notifications` | U (N01) | cursor | `200 page of {id, type, actor{username, display_name, avatar_url}, target{type, id, parent_type?, parent_id?, excerpt}, created_at, read}` | US‑036 |
| GET | `/notifications/unread-count` | U (N01) | — | `200 {count}` | US‑037 |
| POST | `/notifications/{id}/read` | U owner (N02) | — | `204` (404 if not the recipient) | US‑037 |
| POST | `/notifications/read-all` | U (N02) | — | `204` (marks notifications with `created_at` ≤ request time) | US‑037 |
| GET | `/notifications/email-preferences` | U own (N04) | — | `200 {follow_email_enabled}`; `true` until the user changes it. *2026‑12‑09* | US‑048 AC9 |
| PUT | `/notifications/email-preferences` | U own (N04) | `{follow_email_enabled}` (JSON boolean; anything else `422 validation_error`) | `200 {follow_email_enabled}`. Affects only email jobs not yet sent; in‑app notifications are unaffected. *2026‑12‑09* | US‑048 AC9 |
| GET | `/health/live`, `/health/ready` | — | — | `200 {mongo, redis, initialisation, consumer, version}` (`503` unless all are ready) | US‑046 |

---

## 5. Frontend integration notes

- One RTK Query API slice per service (`identityApi`, `coreApi`, `notificationApi`), generated from each service's OpenAPI document. A shared `baseQuery` handles the bearer token and the single‑flight refresh on `401` (US‑003 AC7).
- *As designed:* cache tags such as `Album:{id}`, `Feed`, `Notification` are invalidated by mutations; like/rating mutations update optimistically (US‑032 AC6). *As implemented (2026-12-01):* the generated clients use one coarse tag per OpenAPI tag (for example `catalog`, `reviews`, `feed`), and `frontend/src/api/cacheTags.ts` maps each mutation to the tags it invalidates across areas; its test fails when a mutation has no entry. The rating control shows the chosen value immediately as pending local state and, after success, patches the cached album with the returned aggregate; likes keep a local optimistic state that is rolled back on failure.
- After `PATCH /account`, the SPA updates its own state from the response, because the Core projection may lag by ≤ 2 s.
- *As implemented (2026-12-02):* the unread count is polled every 60 s while the tab is visible (`frontend/src/features/notifications/useUnreadCount.ts`), so a new notification can appear in the UI up to about 60 s after it is available through the API. Neither delay has been measured.

---

## 6. Event contracts (RabbitMQ)

### 6.1 Envelope

```json
{
  "event_id": "01J…(UUIDv7)",
  "type": "core.like.created.v1",
  "occurred_at": "2026-10-18T12:00:00.000Z",
  "producer": "core",
  "correlation_id": "<request id>",
  "payload": { }
}
```

Exchange `musicbox.events` (topic, durable). The routing key is the `type`. Messages are persistent and `content_type=application/json`. Consumers deduplicate by `event_id`.

*Processing order as implemented (2026-12-02):* Core inserts the `inbox` row and runs the handler in one MySQL transaction, then acknowledges. Notification looks up `processed_events`, runs the handler, inserts the `processed_events` document and then acknowledges; these steps are not atomic, so a redelivered event can run its handler twice and the handlers are idempotent themselves (`dedupe_key`, versioned updates). Details: `architecture.md` §4.2.

### 6.2 Topology

| Queue (quorum, `x-delivery-limit=5`, DLX `musicbox.dlx`) | Bindings | Consumer |
|---|---|---|
| `core.identity-events` | `identity.user.#` | Core consumer (`core-consumer` container, `manage.py consume_events`) |
| `notif.identity-events` | `identity.user.#`, `identity.contact.#` (*2026‑12‑04*) | Notification |
| `notif.core-events` | `core.follow.#`, `core.like.#`, `core.comment.#`, `core.content.#` | Notification |
| `*.dlq` | bound to `musicbox.dlx` with the original routing key | manual inspection |

### 6.3 Payloads (v1)

| Type | Payload fields |
|---|---|
| `identity.user.registered.v1` | `user_id`, `username`, `display_name`, `avatar_url`, `profile_version` |
| `identity.user.profile_updated.v1` | `user_id`, `display_name`, `bio`, `avatar_url`, `profile_version` |
| `identity.user.status_changed.v1` | `user_id`, `status` (`active`\|`blocked`), `changed_at` |
| `identity.user.deleted.v1` | `user_id`, `deleted_at` |
| `identity.contact.email_set.v1` | `user_id`, `email`, `contact_version` (≥ 1; always 1 today, because email changes are not supported). Private: only Notification binds `identity.contact.#`; Core never receives it. Written by Identity's outbox in the registration transaction and by the backfill command `python -m identity.cli publish-email-contacts`; anonymised to `<id>@deleted.invalid` on account deletion (ADR‑0010) |
| `core.follow.created.v1` | `follower_id`, `followee_id` |
| `core.like.created.v1` | `liker_id`, `target_type` (post\|review\|comment), `target_id`, `target_owner_id`, `context` {`parent_type`, `parent_id`} for comments, `excerpt` |
| `core.comment.created.v1` | `comment_id`, `author_id`, `target_type` (post\|review), `target_id`, `target_owner_id`, `parent_comment_id?`, `parent_comment_author_id?`, `excerpt`. The two `parent_*` fields are reserved for replies and are always null |
| `core.content.removed.v1` | `target_type`, `target_id`, `reason` (`deleted`\|`hidden`) |
| `core.content.restored.v1` | `target_type`, `target_id` |

Versioning rule: adding optional fields stays in v1. A breaking change publishes `…v2` in parallel until every consumer has migrated.

### 6.4 Notification rules applied by the consumer

| Event | Recipients | Suppressed when |
|---|---|---|
| `core.follow.created` | `followee_id` → FOLLOW | — (self‑follow is impossible) |
| `core.like.created` | `target_owner_id` → LIKE | liker = owner |
| `core.comment.created` | `target_owner_id` → COMMENT | author = recipient |

The `dedupe_key` (`recipient|actor|type|target`) unique index enforces DR‑42. REPLY is reserved for the deferred reply feature. Content moderation hides/restores related notifications; deletion removes them. See ADR-0010 for tombstones and replay.

---

### 6.5 Email rule (optional channel, *2026‑12‑04*)

| Event | Recipient | Email job created when | Skipped at send time when |
|---|---|---|---|
| `core.follow.created` | `followee_id` | `NOTIF_EMAIL_ENABLED=true` **and** the in‑app FOLLOW notification was inserted by this event (new, or its `source_event_id` is this event); job key `FOLLOW\|recipient\|actor`, ids only | recipient not `active` (`recipient_inactive`), no stored address (`no_contact`), address not in `NOTIF_EMAIL_ALLOWED_RECIPIENTS` (`recipient_not_allowed`), actor not `active` (`actor_inactive`), in‑app notification gone (`notification_missing`) |

Delivery is asynchronous through the Amazon SES SMTP interface (TLS), at least once per job within 5 attempts; exactly‑once delivery is not claimed. A `sent` job means SES accepted the message (`250 Ok <id>`), not that it reached the mailbox. Skipped recipients are never redirected. There is no public email endpoint. Contact events are stored also while the channel is disabled, so enabling it later needs no backfill. Settings and job states: `planned-features.md` §1.4 and §0.

---

## 7. Changes against the 2026‑12‑02 proposal

The proposed contracts formerly in this section are implemented as written in §4.2 and §6, with these differences (recorded 2026‑12‑04):

- `join_phrase` on `GET /albums/{id}` `artists[]` already existed before the change; no additive field was needed.
- `GET /artists/{id}` orders albums with `id` as the last tie‑breaker for a deterministic order.
- `GET /discover/albums?sort=top_rated` was not in the proposal; it was decided on 2026‑12‑04 (`planned-features.md` §3A).
- The backfill command publishes contacts for every non‑deleted account (blocked ones included), a superset of "active"; blocked recipients are skipped at send time.
