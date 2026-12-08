from __future__ import annotations

import uuid
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any

from pymongo.errors import DuplicateKeyError

from musicbox_common.events import ContactEmailSetV1
from notifier.db import EMAIL_CONTACTS, USER_SNAPSHOTS, Database
from notifier.snapshots import STATUS_DELETED


async def apply_contact(db: Database, event: ContactEmailSetV1) -> bool:
    snapshot = await db[USER_SNAPSHOTS].find_one({"_id": str(event.user_id)}, {"status": 1})
    if snapshot is not None and snapshot.get("status") == STATUS_DELETED:
        return False
    try:
        result = await db[EMAIL_CONTACTS].update_one(
            {"_id": str(event.user_id), "contact_version": {"$lt": event.contact_version}},
            {
                "$set": {
                    "email": event.email,
                    "contact_version": event.contact_version,
                    "updated_at": datetime.now(UTC),
                }
            },
            upsert=True,
        )
    except DuplicateKeyError:
        return False
    return bool(result.modified_count or result.upserted_id)


async def get_contact(db: Database, user_id: str) -> Mapping[str, Any] | None:
    return await db[EMAIL_CONTACTS].find_one({"_id": user_id})


async def forget_contact(db: Database, user_id: uuid.UUID) -> None:
    await db[EMAIL_CONTACTS].delete_one({"_id": str(user_id)})
