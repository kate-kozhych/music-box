from __future__ import annotations

from typing import Any

import httpx
import pytest
from pydantic import SecretStr
from sqlalchemy import select

from conftest import Register
from identity import cli
from identity.accounts.model import Account
from identity.administration.demo import DEMO_ACCOUNTS
from identity.bootstrap import Container
from identity.kernel.outbox import OutboxEvent
from identity.settings import Settings

pytestmark = pytest.mark.integration

DEMO_PASSWORD = "Listen-Demo-2026"


async def account_rows(container: Container) -> dict[str, tuple[Any, ...]]:
    async with container.session_factory() as session:
        accounts = (await session.scalars(select(Account))).all()
        return {
            a.username: (
                a.id,
                a.email,
                a.password_hash,
                a.display_name,
                a.bio,
                a.role,
                a.status,
                a.profile_version,
                a.updated_at,
            )
            for a in accounts
        }


async def outbox_types(container: Container) -> list[str]:
    async with container.session_factory() as session:
        return list(
            (await session.scalars(select(OutboxEvent.type).order_by(OutboxEvent.event_id))).all()
        )


async def test_us045_seed_creates_at_least_ten_demo_users_who_can_log_in(
    migrated: Settings, container: Container, client: httpx.AsyncClient
) -> None:
    assert await cli._seed_demo(migrated) == 0

    rows = await account_rows(container)
    assert len(DEMO_ACCOUNTS) >= 10
    assert {demo.username for demo in DEMO_ACCOUNTS} <= rows.keys()
    for demo in DEMO_ACCOUNTS[:2]:
        response = await client.post(
            "/api/v1/auth/login", json={"identifier": demo.username, "password": DEMO_PASSWORD}
        )
        assert response.status_code == 200
        assert response.json()["user"]["role"] == "USER"
    assert rows["demo_mira"][4] == DEMO_ACCOUNTS[0].bio


async def test_us045_registration_events_flow_for_every_demo_user(
    migrated: Settings, container: Container
) -> None:
    assert await cli._seed_demo(migrated) == 0

    types = await outbox_types(container)
    assert types.count("identity.user.registered.v1") == len(DEMO_ACCOUNTS)
    assert types.count("identity.user.profile_updated.v1") == len(DEMO_ACCOUNTS)


async def test_us045_seeding_twice_changes_nothing_and_leaves_other_users_alone(
    migrated: Settings, container: Container, register: Register
) -> None:
    assert (await register("own_user")).status_code == 201
    assert await cli._seed_demo(migrated) == 0
    first_rows = await account_rows(container)
    first_events = await outbox_types(container)

    assert await cli._seed_demo(migrated) == 0

    assert await account_rows(container) == first_rows
    assert await outbox_types(container) == first_events
    assert len(first_rows) == len(DEMO_ACCOUNTS) + 1


async def test_us045_a_taken_demo_username_creates_nothing(
    migrated: Settings, container: Container, register: Register
) -> None:
    assert (await register("demo_noor", email="noor@example.com")).status_code == 201
    before = await account_rows(container)

    assert await cli._seed_demo(migrated) == 2

    assert await account_rows(container) == before


async def test_us045_a_demo_password_breaking_the_policy_fails_with_exit_code_2(
    migrated: Settings, container: Container
) -> None:
    weak = migrated.model_copy(update={"demo_password": SecretStr("weak")})

    assert await cli._seed_demo(weak) == 2
    assert await account_rows(container) == {}


def test_seed_demo_is_a_cli_command(monkeypatch: pytest.MonkeyPatch) -> None:
    called: list[Settings] = []

    async def fake(settings: Settings) -> int:
        called.append(settings)
        return 0

    monkeypatch.setattr(cli, "_seed_demo", fake)

    assert cli.main(["seed-demo"]) == 0
    assert len(called) == 1
