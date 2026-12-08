from __future__ import annotations

import httpx
import pytest
from sqlalchemy import delete, select, update

from conftest import PASSWORD, Register, bearer
from identity import cli
from identity.accounts.model import Account
from identity.bootstrap import Container
from identity.kernel.outbox import OutboxEvent
from identity.settings import Settings
from musicbox_common.events import CONTACT_EMAIL_SET, ContactEmailSetV1

pytestmark = pytest.mark.integration


async def contact_events(container: Container) -> list[ContactEmailSetV1]:
    async with container.session_factory() as session:
        rows = await session.scalars(
            select(OutboxEvent)
            .where(OutboxEvent.type == CONTACT_EMAIL_SET)
            .order_by(OutboxEvent.occurred_at)
        )
        return [ContactEmailSetV1.model_validate(row.payload) for row in rows.all()]


async def forget_contact_events(container: Container) -> None:
    async with container.session_factory() as session, session.begin():
        await session.execute(delete(OutboxEvent).where(OutboxEvent.type == CONTACT_EMAIL_SET))


async def test_fr083_backfill_publishes_contacts_for_live_accounts_without_one(
    migrated: Settings, container: Container, register: Register, client: httpx.AsyncClient
) -> None:
    ann = (await register("ann")).json()["user"]["id"]
    blocked = (await register("blocked_user")).json()["user"]["id"]
    gone = await register("gone")
    await forget_contact_events(container)
    async with container.session_factory() as session, session.begin():
        await session.execute(update(Account).where(Account.id == blocked).values(status="blocked"))
    response = await client.request(
        "DELETE",
        "/api/v1/account",
        json={"password": PASSWORD},
        headers=bearer(gone.json()["access_token"]),
    )
    assert response.status_code == 204

    assert await cli._publish_email_contacts(migrated) == 0

    events = await contact_events(container)
    assert sorted((str(e.user_id), e.email, e.contact_version) for e in events) == sorted(
        [(ann, "ann@example.com", 1), (blocked, "blocked_user@example.com", 1)]
    )
    async with container.session_factory() as session:
        unpublished = await session.scalars(
            select(OutboxEvent.published_at).where(OutboxEvent.type == CONTACT_EMAIL_SET)
        )
        assert set(unpublished.all()) == {None}


async def test_fr083_backfill_is_idempotent(
    migrated: Settings, container: Container, register: Register
) -> None:
    await register("ann")
    await register("ben")
    await forget_contact_events(container)

    assert await cli._publish_email_contacts(migrated) == 0
    assert await cli._publish_email_contacts(migrated) == 0

    assert len(await contact_events(container)) == 2


async def test_fr083_backfill_skips_accounts_registered_with_the_event(
    migrated: Settings, container: Container, register: Register
) -> None:
    await register("ann")

    assert await cli._publish_email_contacts(migrated) == 0

    assert [e.email for e in await contact_events(container)] == ["ann@example.com"]
