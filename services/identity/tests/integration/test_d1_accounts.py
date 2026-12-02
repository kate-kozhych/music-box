from __future__ import annotations

import httpx
import pytest
from sqlalchemy import delete, func, select

from conftest import Register
from identity import cli
from identity.accounts.model import Account
from identity.bootstrap import Container
from identity.kernel.outbox import OutboxEvent
from identity.settings import Settings
from musicbox_common.benchmark import d1_user_id

pytestmark = pytest.mark.integration

SMALL = 0.01


async def count(container: Container, model: type[Account] | type[OutboxEvent]) -> int:
    async with container.session_factory() as session:
        return int(await session.scalar(select(func.count()).select_from(model)) or 0)


async def test_d1_accounts_are_written_directly_with_shared_ids_and_no_events(
    migrated: Settings, container: Container, client: httpx.AsyncClient
) -> None:
    assert await cli._generate_d1(migrated, SMALL) == 0

    async with container.session_factory() as session:
        first = await session.get(Account, d1_user_id(1))
    assert first is not None
    assert first.username == "d1_user_0001"
    assert await count(container, Account) == 20
    assert await count(container, OutboxEvent) == 0
    login = await client.post(
        "/api/v1/auth/login", json={"identifier": "d1_user_0020", "password": "Bench-D1-2026"}
    )
    assert login.status_code == 200


async def test_d1_accounts_are_generated_once(migrated: Settings, container: Container) -> None:
    assert await cli._generate_d1(migrated, SMALL) == 0
    assert await cli._generate_d1(migrated, SMALL) == 0

    assert await count(container, Account) == 20


async def test_d1_refuses_a_database_with_ordinary_users(
    migrated: Settings, container: Container, register: Register
) -> None:
    assert (await register("real_person")).status_code == 201

    assert await cli._generate_d1(migrated, SMALL) == 2

    assert await count(container, Account) == 1


async def test_d1_refuses_a_partial_dataset(migrated: Settings, container: Container) -> None:
    assert await cli._generate_d1(migrated, SMALL) == 0
    async with container.session_factory() as session:
        await session.execute(delete(Account).where(Account.id == d1_user_id(3)))
        await session.commit()

    assert await cli._generate_d1(migrated, SMALL) == 2


def test_generate_d1_requires_the_benchmark_flag() -> None:
    with pytest.raises(SystemExit) as excinfo:
        cli.main(["generate-d1"])

    assert excinfo.value.code == 2
