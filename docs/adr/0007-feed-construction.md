# ADR‑0007 — Unified feed: activity log + keyset pagination

**Status:** Proposed · **Date:** 2026‑10‑18 · **Related:** FR‑042…045, DR‑30…34, NFR‑010, PD‑10, PD‑11

## Options

1. **UNION on read** across posts, reviews, ratings and diary entries.
2. **Activity log** (one append‑only table written in the same transaction as the source row), read with a single query.
3. **Fan‑out on write** (a per‑follower inbox table).

## Decision

**Option 2 as the implementation. Options 1 and 3 are evaluated as thesis experiments** (requirements §11.2; numbered §12.3 before the 2026-12-02 renumbering).

- Table `activity(id, actor_id, verb ∈ {POST, REVIEW, RATING, DIARY}, album_id, post_id | review_id | rating_id | diary_entry_id (exactly one, FK ON DELETE CASCADE), is_visible, created_at)`.
- The domain services in Core write and adjust activity rows **in the same transaction** as the change, implementing DR‑31. For example: creating a review deletes the user's `RATING` activity for that album. A rating set together with a review or diary entry creates no `RATING` activity. Hide/restore and private/public toggle `is_visible`.
- Home feed query (MySQL 8.4):
  `SELECT a.* FROM activity a JOIN follows f ON f.followee_id = a.actor_id AND f.follower_id = :me` (`UNION ALL` the viewer's own rows) `JOIN user_profile u ON u.user_id = a.actor_id AND u.status = 'active' WHERE a.is_visible AND (a.created_at, a.id) < (:t, :id) ORDER BY a.created_at DESC, a.id DESC LIMIT :n+1`.
  Indexes: `activity(actor_id, created_at DESC, id DESC)`, `activity(created_at DESC, id DESC)` for explore, `follows(follower_id, followee_id)`.
- **Enrichment without N+1:** one batched query per item type for the page (≤ 4), plus one `liked_by_me` query per likeable type, plus the album summaries. Denormalised `like_count`/`comment_count` columns are updated with `F()` expressions in the like/comment transaction.
- Cursor: base64url(`{"t": created_at µs, "id": id}`). Opaque to clients, validated server‑side (AZ‑16).
- IDs: **UUIDv7** (time‑ordered, so they work as a stable tie‑breaker and index well).

## Historical data and evaluation

Migration `feed.0002_backfill_activity` creates activities for existing sources. Historical ratings have no origin field, so it infers diary-originated ratings using an entry within the preceding second. This is a one-time heuristic and can suppress a coincidental standalone rating; it cannot reconstruct perfect historical provenance. New writes use explicit transactional activity rules.

Explore also has a `(verb, created_at DESC, id DESC)` index for filtered pages. A synthetic 230,000-activity query check was reported during M5; D-1/k6 and the documented latency targets are still unmeasured.

## Implementation note (2026-12-02)

The home query differs from the SQL sketched above. `apps/feed/selectors.py` (`HOME_PAGE`) builds the actor set (followees `UNION ALL` the viewer), joins `user_profile` with `status = 'active'`, and reads each actor's newest visible activities through `JOIN LATERAL (… ORDER BY created_at DESC, id DESC LIMIT n+1)`; the outer query sorts and keeps `n+1` rows. Enrichment uses one joined query (`select_related` of actor, album and source row) instead of one query per item type, plus `liked_by_me` per likeable type and the current ratings of reviewed albums. Explore uses `STRAIGHT_JOIN` on the recency indexes. The experiments in requirements §11.2 have not been run. See `../documentation-reconciliation.md`.

## Consequences

- One extra table and write per content change. The feed stays correct after unfollow, block or hide without any rebuild (US‑030 AC6–7).
- Blocked actors are filtered by joining the user projection, so a block doesn't require mass updates.
- Risk: users who follow 500 accounts. Mitigation and measurement in B‑42.
