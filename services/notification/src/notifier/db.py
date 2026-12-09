from __future__ import annotations

from typing import Any

from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

NOTIFICATIONS = "notifications"
USER_SNAPSHOTS = "user_snapshots"
PROCESSED_EVENTS = "processed_events"
CONTENT_STATES = "content_states"
EMAIL_CONTACTS = "email_contacts"
EMAIL_JOBS = "email_jobs"
EMAIL_PREFERENCES = "email_preferences"

Database = AsyncDatabase[dict[str, Any]]


async def ensure_indexes(
    db: Database, *, processed_event_ttl_days: int = 30, email_job_ttl_days: int = 30
) -> None:
    await db[CONTENT_STATES].update_many(
        {"state": "deleted", "settled_at": {"$ne": None}},
        {"$set": {"settled_at": None}},
    )
    notifications = db[NOTIFICATIONS]
    await notifications.create_index([("dedupe_key", ASCENDING)], name="dedupe_key_uk", unique=True)
    await notifications.create_index(
        [("recipient_id", ASCENDING), ("created_at", DESCENDING), ("_id", DESCENDING)],
        name="recipient_cursor_idx",
    )
    await notifications.create_index(
        [("recipient_id", ASCENDING)],
        name="recipient_unread_idx",
        partialFilterExpression={"read_at": None},
    )
    await notifications.create_index(
        [("target.type", ASCENDING), ("target.id", ASCENDING)], name="target_idx"
    )
    await notifications.create_index([("refs", ASCENDING)], name="refs_idx")
    await notifications.create_index([("actor_id", ASCENDING)], name="actor_idx")

    await db[PROCESSED_EVENTS].create_index(
        [("processed_at", ASCENDING)],
        name="processed_at_ttl",
        expireAfterSeconds=processed_event_ttl_days * 24 * 3600,
    )
    await db[CONTENT_STATES].create_index(
        [("settled_at", ASCENDING)],
        name="settled_at_ttl",
        expireAfterSeconds=processed_event_ttl_days * 24 * 3600,
    )
    await ensure_email_indexes(db, email_job_ttl_days=email_job_ttl_days)


async def ensure_email_indexes(db: Database, *, email_job_ttl_days: int = 30) -> None:
    jobs = db[EMAIL_JOBS]
    await jobs.create_index([("status", ASCENDING), ("next_attempt_at", ASCENDING)], name="due_idx")
    await jobs.create_index([("status", ASCENDING), ("lease_until", ASCENDING)], name="lease_idx")
    await jobs.create_index([("recipient_id", ASCENDING)], name="recipient_idx")
    await jobs.create_index([("actor_id", ASCENDING)], name="actor_idx")
    await jobs.create_index(
        [("finished_at", ASCENDING)],
        name="finished_at_ttl",
        expireAfterSeconds=email_job_ttl_days * 24 * 3600,
    )
