from __future__ import annotations

from pathlib import Path

from celery.beat import EmbeddedService, Scheduler

from musicbox_core.config.celery import app
from musicbox_core.config.settings import base


def test_embedded_beat_keeps_its_schedule_in_memory_and_writes_no_file(tmp_path: Path) -> None:
    embedded = EmbeddedService(
        app,
        schedule_filename=str(tmp_path / "celerybeat-schedule"),
        scheduler_cls=app.conf.beat_scheduler,
    )
    scheduler = embedded.service.scheduler

    assert type(scheduler) is Scheduler
    scheduler._do_sync()
    embedded.service.sync()
    assert list(tmp_path.iterdir()) == []


def test_beat_runs_the_outbox_sweep_and_the_erasure_sweep() -> None:
    assert base.CELERY_BEAT_SCHEDULER == "celery.beat:Scheduler"
    assert {name: entry["task"] for name, entry in base.CELERY_BEAT_SCHEDULE.items()} == {
        "publish-outbox": "platform.publish_outbox",
        "sweep-erasures": "users.sweep_erasures",
    }
