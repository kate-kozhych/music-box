from __future__ import annotations

import pytest

from musicbox_common.benchmark import D1Spec, d1_user_id
from notifier.benchmark import BenchmarkTargetError, backfill_d1_snapshots, main
from notifier.db import USER_SNAPSHOTS, Database

SPEC = D1Spec().scaled(0.01)


async def test_d1_snapshots_are_backfilled_once_through_the_projection(db: Database) -> None:
    assert await backfill_d1_snapshots(db, SPEC) == SPEC.users
    assert await backfill_d1_snapshots(db, SPEC) == 0

    first = await db[USER_SNAPSHOTS].find_one({"_id": str(d1_user_id(1))})
    assert first is not None
    assert (first["username"], first["status"], first["profile_version"]) == (
        "d1_user_0001",
        "active",
        1,
    )
    assert await db[USER_SNAPSHOTS].count_documents({}) == SPEC.users


async def test_d1_snapshots_refuse_a_database_with_real_users(db: Database) -> None:
    await db[USER_SNAPSHOTS].insert_many(
        [{"_id": "a", "username": "demo_mira"}, {"_id": "b", "username": "demo_noor"}]
    )

    with pytest.raises(BenchmarkTargetError):
        await backfill_d1_snapshots(db, SPEC)

    assert await db[USER_SNAPSHOTS].count_documents({}) == 2


def test_d1_snapshot_backfill_requires_the_benchmark_flag() -> None:
    with pytest.raises(SystemExit) as excinfo:
        main([])

    assert excinfo.value.code == 2
