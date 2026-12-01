# ADR-0010 — Account erasure, durable deletion guards and historical replay

**Status:** Implemented backend decision · **Date:** 2026-11-26 · **Related:** ADR-0003/0004/0007, US-009, DR-42/45/53/70, B-27–B-30.

## Context

Events can be duplicated, delayed, acknowledged by an older consumer or redelivered after a service outage. An inbox TTL is a deduplication cache, not proof that a deleted object can safely be forgotten. M5 adds physical account cleanup and notification rules to existing data; neither historical activity provenance nor acknowledged broker messages can be reconstructed perfectly.

## Decisions

1. **Identity:** retain the anonymized account row for audit references and revoke sessions at deletion. In the same database transaction, replace registration/profile outbox names, biography and avatar URLs with tombstone-safe values, including published and unpublished rows. Preserve event IDs, versions and required schema fields. Alembic revision `0002` applies that anonymization to previously deleted accounts. Downgrade does not restore erased personal data.
2. **Core:** `deleted_user(user_id, deleted_at, erased_at)` has no FK to the erasable `user_profile`. Keep the minimal marker permanently. Visibility joins hide the deleted profile immediately after the event is processed; retry-safe batches remove owned data, rebuild affected counters and finally remove the profile. An on-commit task and a periodic sweep retry unfinished markers. The 60-second/p95 targets still require measured evaluation under the documented workload.
3. **Notification:** retain anonymized deleted user snapshots and `content_states` deletion markers permanently. `content_states._id` is a `type:id` reference; a deleted state wins over later visibility events. `settled_at` is null for hidden/deleted states, so Mongo TTL does not remove them. Visible states and processed-event IDs retain the configured 30-day TTL. Startup changes existing deleted states to non-expiring markers. Already-expired markers cannot be recovered automatically; retained removal events may be replayed to reconstruct them.
4. **Visibility versus deletion:** moderation hides/restores related notifications using `refs`/`hidden_refs`; physical deletion removes them. User blocking preserves stored likes but excludes them from visible counters; unblocking rebuilds counters. Account deletion removes owned likes and rebuilds affected counters. Unblocking an already active account is idempotent `204`.
5. **Replay is explicit:** Core's `replay_events` command copies retained, published LIKE/COMMENT/content events before a supplied cutoff into new outbox rows. Dry-run is the default. UUIDv5 replay IDs are deterministic per original UUIDv7 event and label; repeating the same label creates no additional copies. A new label creates another delivery and must be deliberate. Consumers still apply business-key deduplication and deletion guards.
6. **Replay semantics:** original `occurred_at` and payload are retained, but newly created notifications are unread and dated when replayed. Notifications already present are not re-dated. This is an operational recovery tool, not historical event sourcing. Acknowledged messages do not reappear from RabbitMQ, and purged source outbox rows cannot be recovered by this command. Historical replay may conflict with a user's expectation that an old inbox remains read.
7. **Feed backfill:** migration `feed.0002_backfill_activity` creates activities for existing content. Historical ratings lack an origin field: a diary entry in the preceding second is used as a heuristic to suppress a separate rating activity. Coincidental writes can be misclassified. New writes apply explicit transactional rules; backfill is not evidence of perfect historical reconstruction.

## Limits and operational consequences

- Minimal UUID/state tombstones grow with deleted users/content. They are necessary because the broker/replay horizon is not bounded to 30 days. They are not user-visible content and must not be expired as routine cache cleanup.
- Anonymizing Identity's source outbox cannot retract messages already published to a broker, logs, backups or exports. Core retains historical interaction-event payloads (including excerpts) for replay. A broader event/log/backup retention and content-redaction policy remains security/evaluation work; do not describe account erasure as deletion of every historical copy.
- Visible-state ordering is remembered for 30 days; replaying older moderation transitions requires an operator-selected cutoff and review. Deletion guards do not expire.
- Deletion/notification latency, D-1/k6 performance and production-like recovery measurements remain B-40/B-42/B-52 work. Functional smoke and small synthetic checks do not satisfy those gates.
- The API and data-design documentation must distinguish implemented behavior from deferred replies, favourites, role changes, user search and artist pages.
