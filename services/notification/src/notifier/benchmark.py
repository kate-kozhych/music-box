from __future__ import annotations

import argparse
import asyncio
import logging
import sys
from typing import Any

from pymongo import AsyncMongoClient

from musicbox_common.benchmark import D1_USERNAME_PREFIX, D1Spec, d1_user_id, d1_username
from musicbox_common.events import UserRegisteredV1
from musicbox_common.logging import configure
from notifier.db import USER_SNAPSHOTS, Database
from notifier.settings import Settings
from notifier.snapshots import apply_registered

log = logging.getLogger("notifier.benchmark")


class BenchmarkTargetError(Exception):
    pass


async def backfill_d1_snapshots(db: Database, spec: D1Spec) -> int:
    others = await db[USER_SNAPSHOTS].count_documents(
        {"username": {"$not": {"$regex": f"^{D1_USERNAME_PREFIX}"}}}
    )
    if others > 1:
        raise BenchmarkTargetError(
            "The database holds non-benchmark user snapshots. "
            "D-1 runs only in a separate, empty Compose project."
        )
    created = 0
    for number in range(1, spec.users + 1):
        event = UserRegisteredV1(
            user_id=d1_user_id(number),
            username=d1_username(number),
            display_name=f"D-1 user {number:04d}",
            avatar_url=None,
            profile_version=1,
        )
        created += await apply_registered(db, event)
    return created


async def _run(settings: Settings, scale: float) -> int:
    client: AsyncMongoClient[Any] = AsyncMongoClient(settings.mongo_url.get_secret_value())
    try:
        created = await backfill_d1_snapshots(client[settings.mongo_db], D1Spec().scaled(scale))
    except BenchmarkTargetError as error:
        log.error("D-1 backfill refused", extra={"reason": str(error)})
        return 2
    finally:
        await client.close()
    log.info("D-1 user snapshots ready", extra={"created_count": created})
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="notifier.benchmark")
    parser.add_argument("--scale", type=float, default=1.0)
    parser.add_argument("--benchmark-stack", action="store_true", required=True)
    args = parser.parse_args(argv)
    settings = Settings()
    configure("notification-benchmark", settings.log_level)
    return asyncio.run(_run(settings, args.scale))


if __name__ == "__main__":
    sys.exit(main())
