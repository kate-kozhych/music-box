from __future__ import annotations

import uuid
from datetime import UTC, datetime

from notifier.db import EMAIL_PREFERENCES, Database

FOLLOW_EMAIL_DEFAULT = True


async def follow_email_enabled(db: Database, user_id: str) -> bool:
    stored = await db[EMAIL_PREFERENCES].find_one({"_id": user_id}, {"follow_email_enabled": 1})
    if stored is None:
        return FOLLOW_EMAIL_DEFAULT
    return bool(stored.get("follow_email_enabled", FOLLOW_EMAIL_DEFAULT))


async def set_follow_email(db: Database, user_id: str, enabled: bool) -> bool:
    await db[EMAIL_PREFERENCES].update_one(
        {"_id": user_id},
        {"$set": {"follow_email_enabled": enabled, "updated_at": datetime.now(UTC)}},
        upsert=True,
    )
    return enabled


async def forget_preferences(db: Database, user_id: uuid.UUID) -> None:
    await db[EMAIL_PREFERENCES].delete_one({"_id": str(user_id)})
