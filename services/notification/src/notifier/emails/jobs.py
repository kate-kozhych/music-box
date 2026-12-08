from __future__ import annotations

import uuid
from datetime import UTC, datetime

from pymongo.errors import DuplicateKeyError

from musicbox_common.events import FollowCreatedV1
from notifier.db import EMAIL_JOBS, NOTIFICATIONS, Database
from notifier.notifications import FOLLOW, TARGET_USER, dedupe_key

PENDING = "pending"
SENDING = "sending"
SENT = "sent"
SKIPPED = "skipped"
FAILED = "failed"
OPEN_STATUSES = (PENDING, SENDING)


def follow_job_id(recipient_id: str, actor_id: str) -> str:
    return f"{FOLLOW}|{recipient_id}|{actor_id}"


def follow_notification_key(recipient_id: str, actor_id: str) -> str:
    return dedupe_key(recipient_id, actor_id, FOLLOW, {"type": TARGET_USER, "id": actor_id})


async def enqueue_follow_email(
    db: Database, event: FollowCreatedV1, source_event_id: uuid.UUID
) -> bool:
    recipient_id, actor_id = str(event.followee_id), str(event.follower_id)
    notification_key = follow_notification_key(recipient_id, actor_id)
    notification = await db[NOTIFICATIONS].find_one(
        {"dedupe_key": notification_key}, {"source_event_id": 1}
    )
    if notification is None or notification.get("source_event_id") != str(source_event_id):
        return False
    now = datetime.now(UTC)
    try:
        result = await db[EMAIL_JOBS].update_one(
            {"_id": follow_job_id(recipient_id, actor_id)},
            {
                "$setOnInsert": {
                    "type": FOLLOW,
                    "recipient_id": recipient_id,
                    "actor_id": actor_id,
                    "notification_key": notification_key,
                    "source_event_id": str(source_event_id),
                    "status": PENDING,
                    "attempts": 0,
                    "next_attempt_at": now,
                    "lease_until": None,
                    "lease_token": None,
                    "skip_reason": None,
                    "error_code": None,
                    "provider_message_id": None,
                    "created_at": now,
                    "updated_at": now,
                    "finished_at": None,
                }
            },
            upsert=True,
        )
    except DuplicateKeyError:
        return False
    return result.upserted_id is not None


async def drop_open_jobs_for_user(db: Database, user_id: uuid.UUID) -> int:
    result = await db[EMAIL_JOBS].delete_many(
        {
            "status": {"$in": list(OPEN_STATUSES)},
            "$or": [{"recipient_id": str(user_id)}, {"actor_id": str(user_id)}],
        }
    )
    return result.deleted_count
