from __future__ import annotations

import uuid
from collections.abc import Callable
from typing import Any

import pytest
from httpx import AsyncClient

from notifier.db import EMAIL_PREFERENCES, Database

pytestmark = [pytest.mark.integration, pytest.mark.api]
TokenFactory = Callable[..., str]
PATH = "/api/v1/notifications/email-preferences"


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def preference(client: AsyncClient, headers: dict[str, str]) -> Any:
    response = await client.get(PATH, headers=headers)
    assert response.status_code == 200
    return response.json()


async def test_us048_ac9_guests_cannot_read_or_change_email_preferences(
    client: AsyncClient,
) -> None:
    assert (await client.get(PATH)).status_code == 401
    assert (await client.put(PATH, json={"follow_email_enabled": False})).status_code == 401


async def test_us048_ac9_the_follow_email_is_on_by_default(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    assert await preference(client, bearer(make_token())) == {"follow_email_enabled": True}


async def test_us048_ac9_turning_it_off_is_stored_and_can_be_turned_back_on(
    client: AsyncClient, make_token: TokenFactory, db: Database
) -> None:
    user = uuid.uuid4()
    headers = bearer(make_token(user))

    off = await client.put(PATH, headers=headers, json={"follow_email_enabled": False})

    assert (off.status_code, off.json()) == (200, {"follow_email_enabled": False})
    assert await preference(client, headers) == {"follow_email_enabled": False}
    stored = await db[EMAIL_PREFERENCES].find_one({"_id": str(user)}) or {}
    assert stored["follow_email_enabled"] is False

    on = await client.put(PATH, headers=headers, json={"follow_email_enabled": True})

    assert (on.status_code, on.json()) == (200, {"follow_email_enabled": True})
    assert await preference(client, bearer(make_token(user))) == {"follow_email_enabled": True}


@pytest.mark.parametrize("role", ["USER", "ADMIN"])
async def test_us048_ac9_only_the_owner_reads_and_changes_the_setting(
    client: AsyncClient, make_token: TokenFactory, role: str
) -> None:
    owner = bearer(make_token(uuid.uuid4()))
    await client.put(PATH, headers=owner, json={"follow_email_enabled": False})

    other = bearer(make_token(uuid.uuid4(), username="ben", role=role))

    assert await preference(client, other) == {"follow_email_enabled": True}
    await client.put(PATH, headers=other, json={"follow_email_enabled": True})
    assert await preference(client, owner) == {"follow_email_enabled": False}


@pytest.mark.parametrize("body", [{}, {"follow_email_enabled": "no"}, {"follow_email_enabled": 0}])
async def test_us048_ac9_an_invalid_body_changes_nothing(
    client: AsyncClient, make_token: TokenFactory, body: dict[str, Any]
) -> None:
    headers = bearer(make_token())

    response = await client.put(PATH, headers=headers, json=body)

    assert response.status_code == 422
    assert await preference(client, headers) == {"follow_email_enabled": True}
