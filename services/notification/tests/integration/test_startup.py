from __future__ import annotations

import time
import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from functools import partial
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pymongo.errors import OperationFailure, ServerSelectionTimeoutError

from musicbox_common.events import LIKE_CREATED, Envelope
from notifier import app as app_module
from notifier.bootstrap import StoreBootstrap
from notifier.db import CONTENT_STATES, NOTIFICATIONS, Database, ensure_indexes
from notifier.inbox import CORE_HANDLERS, process_event
from notifier.settings import Settings

pytestmark = pytest.mark.integration


def _late_like(liker: uuid.UUID, owner: uuid.UUID, post: uuid.UUID) -> Envelope:
    payload = {
        "liker_id": str(liker),
        "target_type": "post",
        "target_id": str(post),
        "target_owner_id": str(owner),
        "context": None,
        "excerpt": "Hello",
    }
    return Envelope(
        event_id=uuid.uuid4(),
        type=LIKE_CREATED,
        occurred_at=datetime.now(UTC),
        producer="core",
        payload=payload,
    )


def _settings(*, consumers: bool) -> Settings:
    return Settings(consumers_enabled=consumers)  # type: ignore[call-arg]


def _failing(times: float) -> Callable[..., Any]:
    calls = {"count": 0}

    async def initialise(db: Database, **options: Any) -> None:
        calls["count"] += 1
        if calls["count"] <= times:
            raise OperationFailure("index options conflict")
        await ensure_indexes(db, **options)

    return initialise


def _spy_consumer(app: FastAPI) -> list[str]:
    started: list[str] = []

    async def run() -> None:
        started.append("run")

    app.state.consumer.run = run
    return started


def _eventually(check: Callable[[], bool], timeout: float = 5.0) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if check():
            return True
        time.sleep(0.02)
    return check()


@pytest.fixture
def fast_retries(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app_module, "BOOTSTRAP_INITIAL_BACKOFF_S", 0.01)
    monkeypatch.setattr(app_module, "BOOTSTRAP_MAX_BACKOFF_S", 0.05)


def test_consumers_never_start_while_mongo_initialisation_fails(
    monkeypatch: pytest.MonkeyPatch, fast_retries: None
) -> None:
    monkeypatch.setattr(app_module, "ensure_indexes", _failing(float("inf")))
    app = app_module.create_app(_settings(consumers=True))
    started = _spy_consumer(app)

    with TestClient(app) as client:
        time.sleep(0.2)
        live = client.get("/health/live")
        ready = client.get("/health/ready")

    assert live.status_code == 200
    assert ready.status_code == 503
    assert ready.json()["initialisation"] == "pending"
    assert ready.json()["mongo"] == "ok"
    assert started == []
    assert app.state.bootstrap.state == "stopped"


def test_initialisation_is_retried_and_consumers_start_only_afterwards(
    monkeypatch: pytest.MonkeyPatch, fast_retries: None
) -> None:
    monkeypatch.setattr(app_module, "ensure_indexes", _failing(2))
    app = app_module.create_app(_settings(consumers=True))
    started = _spy_consumer(app)

    with TestClient(app):
        assert _eventually(lambda: started == ["run"])
        assert app.state.bootstrap.state == "ready"


def test_readiness_turns_true_once_initialisation_recovers(
    monkeypatch: pytest.MonkeyPatch, fast_retries: None
) -> None:
    monkeypatch.setattr(app_module, "ensure_indexes", _failing(2))
    app = app_module.create_app(_settings(consumers=False))

    with TestClient(app) as client:
        assert _eventually(lambda: client.get("/health/ready").status_code == 200)
        assert client.get("/health/ready").json()["initialisation"] == "ready"


async def test_bootstrap_stops_retrying_on_shutdown() -> None:
    attempts = 0

    async def unavailable() -> None:
        nonlocal attempts
        attempts += 1
        raise ServerSelectionTimeoutError("mongo down")

    bootstrap = StoreBootstrap(unavailable, initial_backoff=0.01, max_backoff=0.01)
    assert not await bootstrap.attempt()
    bootstrap.stop()

    assert not await bootstrap.wait_until_ready()
    assert bootstrap.state == "stopped"
    assert attempts == 1


async def test_restarts_rerun_the_upgrade_idempotently_and_keep_rejecting_late_events(
    db: Database,
) -> None:
    owner, liker, post = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await db[CONTENT_STATES].insert_one(
        {"_id": f"post:{post}", "state": "deleted", "settled_at": datetime.now(UTC)}
    )
    indexes_before = None
    for _ in range(2):
        bootstrap = StoreBootstrap(partial(ensure_indexes, db))
        assert await bootstrap.attempt()
        indexes = await db[CONTENT_STATES].index_information()
        assert indexes_before in (None, indexes)
        indexes_before = indexes

    await process_event(db, _late_like(liker, owner, post), CORE_HANDLERS)

    state = await db[CONTENT_STATES].find_one({"_id": f"post:{post}"})
    assert state is not None
    assert state["settled_at"] is None
    assert await db[NOTIFICATIONS].count_documents({}) == 0


def test_an_enabled_email_channel_runs_beside_readiness_without_reaching_ses() -> None:
    settings = Settings(  # type: ignore[call-arg]
        consumers_enabled=False,
        email_enabled=True,
        ses_region="eu-central-1",
        ses_smtp_host="127.0.0.1",
        ses_smtp_port=9,
        ses_smtp_username="stub-user",
        ses_smtp_password="stub-password",
        email_from="musicbox <no-reply@example.com>",
        email_allowed_recipients="ann@example.com",
    )
    app = app_module.create_app(settings)

    with TestClient(app) as client:
        assert _eventually(lambda: app.state.email_dispatcher.state == "running")
        ready = client.get("/health/ready")
        assert ready.status_code == 200
        assert "email" not in ready.json()

    assert app.state.email_dispatcher.state == "stopped"
