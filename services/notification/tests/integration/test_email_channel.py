from __future__ import annotations

import logging
import re
import uuid
from collections.abc import Mapping
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from musicbox_common.events import (
    CONTACT_EMAIL_SET,
    FOLLOW_CREATED,
    USER_DELETED,
    USER_REGISTERED,
    USER_STATUS_CHANGED,
    Envelope,
)
from notifier import notifications
from notifier.channels.email import OutgoingEmail, PermanentEmailError, TransientEmailError
from notifier.db import EMAIL_CONTACTS, EMAIL_JOBS, EMAIL_PREFERENCES, NOTIFICATIONS, Database
from notifier.emails.dispatcher import DispatchPolicy, EmailDispatcher, EmailIdentity
from notifier.emails.jobs import follow_job_id
from notifier.emails.preferences import follow_email_enabled, set_follow_email
from notifier.inbox import (
    CORE_QUEUE,
    IDENTITY_HANDLERS,
    IDENTITY_QUEUE,
    ROUTES,
    process_event,
    routes,
)

pytestmark = pytest.mark.integration

SENDER = "musicbox <no-reply@example.com>"
BASE_URL = "http://localhost:8080"


class ProcessCrashError(BaseException):
    pass


class FakeSender:
    def __init__(self, *outcomes: Any) -> None:
        self.sent: list[OutgoingEmail] = []
        self._outcomes = list(outcomes)

    async def send(self, message: OutgoingEmail) -> str | None:
        self.sent.append(message)
        outcome = self._outcomes.pop(0) if self._outcomes else None
        if isinstance(outcome, BaseException):
            raise outcome
        return outcome if isinstance(outcome, str) else f"ses-{len(self.sent)}"


class Clock:
    def __init__(self) -> None:
        self.now = datetime.now(UTC) + timedelta(seconds=1)
        self.monotonic = 1000.0
        self.slept: list[float] = []

    def __call__(self) -> datetime:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += timedelta(seconds=seconds)
        self.monotonic += seconds

    async def sleep(self, seconds: float) -> None:
        self.slept.append(seconds)
        self.advance(seconds)


def event(event_type: str, payload: Mapping[str, Any]) -> Envelope:
    producer = "identity" if event_type.startswith("identity") else "core"
    return Envelope(
        event_id=uuid.uuid4(),
        type=event_type,
        occurred_at=datetime.now(UTC),
        producer=producer,
        payload=dict(payload),
    )


def handlers_for(envelope: Envelope, *, email_enabled: bool) -> Mapping[str, Any]:
    identity, core = routes(email_enabled=email_enabled)
    return identity[1] if envelope.type.startswith("identity") else core[1]


async def deliver(db: Database, *envelopes: Envelope, email_enabled: bool = True) -> None:
    for envelope in envelopes:
        await process_event(db, envelope, handlers_for(envelope, email_enabled=email_enabled))


def registered(user: uuid.UUID, username: str) -> Envelope:
    return event(
        USER_REGISTERED,
        {
            "user_id": str(user),
            "username": username,
            "display_name": username.capitalize(),
            "profile_version": 1,
        },
    )


def contact(user: uuid.UUID, email: str, version: int = 1) -> Envelope:
    return event(
        CONTACT_EMAIL_SET, {"user_id": str(user), "email": email, "contact_version": version}
    )


def follow(follower: uuid.UUID, followee: uuid.UUID) -> Envelope:
    return event(FOLLOW_CREATED, {"follower_id": str(follower), "followee_id": str(followee)})


def status(user: uuid.UUID, value: str) -> Envelope:
    return event(
        USER_STATUS_CHANGED,
        {"user_id": str(user), "status": value, "changed_at": datetime.now(UTC).isoformat()},
    )


def deleted(user: uuid.UUID) -> Envelope:
    return event(USER_DELETED, {"user_id": str(user), "deleted_at": datetime.now(UTC).isoformat()})


async def people(
    db: Database, *, ann_email: str = "ann@example.com"
) -> tuple[uuid.UUID, uuid.UUID]:
    ann, ben = uuid.uuid4(), uuid.uuid4()
    await deliver(
        db,
        registered(ann, "ann"),
        registered(ben, "ben"),
        contact(ann, ann_email),
        contact(ben, "ben@example.com"),
    )
    return ann, ben


def dispatcher(
    db: Database,
    sender: FakeSender,
    clock: Clock,
    *,
    allowed: frozenset[str] = frozenset({"ann@example.com"}),
    min_interval: float = 0.0,
) -> EmailDispatcher:
    return EmailDispatcher(
        db,
        sender,
        EmailIdentity(sender=SENDER, allowed_recipients=allowed, public_base_url=BASE_URL),
        policy=DispatchPolicy(min_interval_seconds=min_interval),
        clock=clock,
        sleep=clock.sleep,
        monotonic=lambda: clock.monotonic,
    )


async def jobs(db: Database) -> list[dict[str, Any]]:
    return [job async for job in db[EMAIL_JOBS].find({})]


async def the_job(db: Database) -> dict[str, Any]:
    (job,) = await jobs(db)
    return job


def as_utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=UTC)


async def test_disabled_channel_creates_in_app_notifications_and_no_email_jobs(
    db: Database,
) -> None:
    ann, ben = await people(db)

    await deliver(db, follow(ben, ann), email_enabled=False)

    assert await notifications.unread_count(db, ann) == 1
    assert await jobs(db) == []
    assert routes(email_enabled=False) == ROUTES


async def test_contacts_are_stored_while_the_channel_is_disabled(db: Database) -> None:
    ann = uuid.uuid4()

    await deliver(db, contact(ann, "ann@example.com"), email_enabled=False)

    assert (await db[EMAIL_CONTACTS].find_one({"_id": str(ann)}) or {})["email"] == (
        "ann@example.com"
    )


async def test_a_new_follow_creates_one_job_next_to_the_unchanged_notification(
    db: Database,
) -> None:
    ann, ben = await people(db)

    await deliver(db, follow(ben, ann))

    job = await the_job(db)
    assert job["_id"] == follow_job_id(str(ann), str(ben))
    assert (job["status"], job["attempts"], job["recipient_id"], job["actor_id"]) == (
        "pending",
        0,
        str(ann),
        str(ben),
    )
    assert "email" not in job
    (shown,) = (await notifications.list_for_recipient(db, ann, limit=10)).documents
    assert (shown["type"], shown["actor_id"], shown["read_at"]) == ("FOLLOW", str(ben), None)


async def test_redelivery_and_a_repeated_follow_create_no_second_job(db: Database) -> None:
    ann, ben = await people(db)
    first = follow(ben, ann)

    await deliver(db, first)
    await process_event(db, first, handlers_for(first, email_enabled=True))
    await deliver(db, follow(ben, ann))

    assert len(await jobs(db)) == 1
    assert await db[NOTIFICATIONS].count_documents({}) == 1


async def test_a_job_is_not_recreated_from_an_older_notification_after_it_finished(
    db: Database,
) -> None:
    ann, ben = await people(db)
    clock = Clock()
    await deliver(db, follow(ben, ann))
    await dispatcher(db, FakeSender(), clock).dispatch_once()

    await deliver(db, follow(ben, ann))

    assert [job["status"] for job in await jobs(db)] == ["sent"]


async def test_the_dispatcher_sends_a_plain_text_email_and_marks_it_sent(db: Database) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    sender, clock = FakeSender("0100019a-ses-message-id"), Clock()

    assert await dispatcher(db, sender, clock).dispatch_once() is True

    (message,) = sender.sent
    assert (message.sender, message.recipient) == (SENDER, "ann@example.com")
    assert message.subject == "Ben (@ben) started following you"
    assert f"{BASE_URL}/u/ben" in message.body
    job = await the_job(db)
    assert (job["status"], job["attempts"], job["provider_message_id"]) == (
        "sent",
        1,
        "0100019a-ses-message-id",
    )
    assert job["lease_token"] is None
    assert job["finished_at"] is not None
    assert await dispatcher(db, sender, clock).dispatch_once() is False


async def test_the_allow_list_ignores_case_and_surrounding_space(db: Database) -> None:
    ann, ben = await people(db, ann_email=" Ann@Example.COM ")
    await deliver(db, follow(ben, ann))
    sender = FakeSender()

    await dispatcher(db, sender, Clock()).dispatch_once()

    assert len(sender.sent) == 1
    assert (await the_job(db))["status"] == "sent"


async def test_recipients_outside_the_allow_list_are_skipped_without_a_send(
    db: Database,
) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ann, ben))
    sender = FakeSender()

    await dispatcher(db, sender, Clock()).dispatch_once()

    assert sender.sent == []
    job = await the_job(db)
    assert (job["status"], job["skip_reason"]) == ("skipped", "recipient_not_allowed")


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        ("recipient_blocked", "recipient_inactive"),
        ("actor_blocked", "actor_inactive"),
        ("no_contact", "no_contact"),
        ("notification_gone", "notification_missing"),
    ],
)
async def test_jobs_that_should_not_be_sent_are_skipped(
    db: Database, change: str, reason: str
) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    if change == "recipient_blocked":
        await deliver(db, status(ann, "blocked"))
    elif change == "actor_blocked":
        await deliver(db, status(ben, "blocked"))
    elif change == "no_contact":
        await db[EMAIL_CONTACTS].delete_many({})
    else:
        await db[NOTIFICATIONS].delete_many({})
    sender = FakeSender()

    await dispatcher(db, sender, Clock()).dispatch_once()

    assert sender.sent == []
    job = await the_job(db)
    assert (job["status"], job["skip_reason"]) == ("skipped", reason)


async def test_an_actor_without_a_profile_snapshot_yet_is_retried(db: Database) -> None:
    ann, stranger = uuid.uuid4(), uuid.uuid4()
    await deliver(db, registered(ann, "ann"), contact(ann, "ann@example.com"))
    await deliver(db, follow(stranger, ann))
    sender, clock = FakeSender(), Clock()

    await dispatcher(db, sender, clock).dispatch_once()

    job = await the_job(db)
    assert (job["status"], job["error_code"]) == ("pending", "actor_profile_pending")
    await deliver(db, registered(stranger, "stranger"))
    clock.advance(60)
    await dispatcher(db, sender, clock).dispatch_once()
    assert (await the_job(db))["status"] == "sent"
    assert sender.sent[0].subject.startswith("Stranger (@stranger)")


@pytest.mark.parametrize(
    "error",
    [
        TransientEmailError("smtp_error", 421),
        TransientEmailError("message_rejected", 451),
        TransientEmailError("smtp_error", 454),
        TransientEmailError("timeout"),
    ],
)
async def test_transient_failures_back_off_and_fail_after_the_attempt_limit(
    db: Database, error: TransientEmailError
) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    sender, clock = FakeSender(*[error] * 10), Clock()
    worker = dispatcher(db, sender, clock)
    delays = []

    for _ in range(4):
        before = clock.now
        await worker.dispatch_once()
        job = await the_job(db)
        assert (job["status"], job["error_code"]) == ("pending", error.code)
        delays.append((as_utc(job["next_attempt_at"]) - before).total_seconds())
        assert await worker.dispatch_once() is False
        clock.advance(delays[-1])
    await worker.dispatch_once()

    assert [round(delay) for delay in delays] == [60, 300, 900, 3600]
    job = await the_job(db)
    assert (job["status"], job["attempts"], job["error_code"]) == ("failed", 5, error.code)
    assert len(sender.sent) == 5
    clock.advance(7200)
    assert await worker.dispatch_once() is False


async def test_a_permanent_rejection_fails_at_once(db: Database) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    sender = FakeSender(PermanentEmailError("message_rejected", 554))

    await dispatcher(db, sender, Clock()).dispatch_once()

    job = await the_job(db)
    assert (job["status"], job["attempts"], job["error_code"]) == ("failed", 1, "smtp_554")


async def test_an_unexpected_sender_error_is_retried_like_a_transient_one(db: Database) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))

    await dispatcher(db, FakeSender(RuntimeError("boom")), Clock()).dispatch_once()

    job = await the_job(db)
    assert (job["status"], job["error_code"]) == ("pending", "unexpected_error")


async def test_crash_after_acceptance_is_resent_after_the_lease_expires(db: Database) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    before = (await notifications.list_for_recipient(db, ann, limit=10)).documents
    clock = Clock()
    crashed = FakeSender(ProcessCrashError())

    with pytest.raises(ProcessCrashError):
        await dispatcher(db, crashed, clock).dispatch_once()

    leased = await the_job(db)
    assert (leased["status"], leased["attempts"]) == ("sending", 1)
    restarted = FakeSender()
    assert await dispatcher(db, restarted, clock).dispatch_once() is False
    clock.advance(DispatchPolicy().lease_seconds + 1)
    assert await dispatcher(db, restarted, clock).dispatch_once() is True

    assert len(crashed.sent) + len(restarted.sent) == 2
    assert crashed.sent[0].recipient == restarted.sent[0].recipient == "ann@example.com"
    job = await the_job(db)
    assert (job["status"], job["attempts"], job["provider_message_id"]) == ("sent", 2, "ses-1")
    assert (await notifications.list_for_recipient(db, ann, limit=10)).documents == before


async def test_a_worker_that_lost_its_lease_cannot_overwrite_the_new_owner(
    db: Database,
) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    clock = Clock()
    slow = dispatcher(db, FakeSender(), clock)
    stale = await slow.claim()
    assert stale is not None
    clock.advance(DispatchPolicy().lease_seconds + 1)
    await dispatcher(db, FakeSender(PermanentEmailError("smtp_error", 550)), clock).dispatch_once()

    await slow.process(stale)

    job = await the_job(db)
    assert (job["status"], job["error_code"]) == ("failed", "smtp_550")


async def test_crashes_beyond_the_attempt_limit_end_the_job(db: Database) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    clock = Clock()
    for _ in range(DispatchPolicy().max_attempts):
        with pytest.raises(ProcessCrashError):
            await dispatcher(db, FakeSender(ProcessCrashError()), clock).dispatch_once()
        clock.advance(DispatchPolicy().lease_seconds + 1)
    sender = FakeSender()

    await dispatcher(db, sender, clock).dispatch_once()

    assert sender.sent == []
    job = await the_job(db)
    assert (job["status"], job["error_code"]) == ("failed", "attempts_exhausted")


async def test_sends_keep_the_minimum_interval(db: Database) -> None:
    ann, ben = await people(db)
    cat = uuid.uuid4()
    await deliver(db, registered(cat, "cat"), follow(ben, ann), follow(cat, ann))
    sender, clock = FakeSender(), Clock()
    worker = dispatcher(db, sender, clock, min_interval=1.5)

    await worker.dispatch_once()
    clock.monotonic += 0.5
    await worker.dispatch_once()

    assert len(sender.sent) == 2
    assert clock.slept == [pytest.approx(1.0)]


async def test_older_contact_versions_never_replace_newer_ones(db: Database) -> None:
    ann = uuid.uuid4()

    await deliver(db, contact(ann, "new@example.com", 2), contact(ann, "old@example.com", 1))

    stored = await db[EMAIL_CONTACTS].find_one({"_id": str(ann)}) or {}
    assert (stored["email"], stored["contact_version"]) == ("new@example.com", 2)


async def test_deletion_forgets_the_contact_and_drops_open_jobs_only(db: Database) -> None:
    ann, ben = await people(db)
    cat = uuid.uuid4()
    await deliver(db, registered(cat, "cat"), contact(cat, "cat@example.com"))
    await deliver(db, follow(ann, cat))
    await dispatcher(db, FakeSender(), Clock(), allowed=frozenset()).dispatch_once()
    await deliver(db, follow(ben, ann), follow(ann, ben))

    await deliver(db, deleted(ann))

    assert await db[EMAIL_CONTACTS].find_one({"_id": str(ann)}) is None
    assert [(job["recipient_id"], job["status"]) for job in await jobs(db)] == [
        (str(cat), "skipped")
    ]


async def test_a_contact_arriving_after_deletion_is_ignored(db: Database) -> None:
    ann = uuid.uuid4()

    await deliver(db, deleted(ann), contact(ann, "ann@example.com"))

    assert await db[EMAIL_CONTACTS].count_documents({}) == 0


async def test_dispatcher_logs_carry_no_addresses(
    db: Database, caplog: pytest.LogCaptureFixture
) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann), follow(ann, ben))
    clock = Clock()
    caplog.set_level(logging.DEBUG, logger="notifier")
    sender = FakeSender(TransientEmailError("smtp_error", 421))

    for _ in range(3):
        await dispatcher(db, sender, clock).dispatch_once()
        clock.advance(3600)

    records = [record for record in caplog.records if record.name.startswith("notifier")]
    logged = " ".join(f"{record.getMessage()} {record.__dict__}" for record in records)
    assert records
    assert not re.search(r"[\w.+-]+@example\.com", logged, re.IGNORECASE)


def test_only_the_notification_identity_queue_binds_contact_events() -> None:
    def matches(pattern: str, key: str) -> bool:
        regex = re.escape(pattern).replace(r"\#", ".*").replace(r"\*", r"[^.]+")
        return re.fullmatch(regex, key) is not None

    assert any(matches(pattern, CONTACT_EMAIL_SET) for pattern in IDENTITY_QUEUE.bindings)
    assert not any(matches(pattern, CONTACT_EMAIL_SET) for pattern in CORE_QUEUE.bindings)
    assert CONTACT_EMAIL_SET in IDENTITY_HANDLERS


async def test_us048_ac9_the_follow_email_is_on_by_default(db: Database) -> None:
    ann, _ = await people(db)

    assert await follow_email_enabled(db, str(ann)) is True
    assert await db[EMAIL_PREFERENCES].count_documents({}) == 0


async def test_us048_ac9_an_opted_out_recipient_keeps_the_in_app_notification_and_gets_no_email(
    db: Database,
) -> None:
    ann, ben = await people(db)
    await set_follow_email(db, str(ann), False)
    await deliver(db, follow(ben, ann))
    sender = FakeSender()

    assert await dispatcher(db, sender, Clock()).dispatch_once() is True

    assert sender.sent == []
    (job,) = await jobs(db)
    assert (job["status"], job["skip_reason"]) == ("skipped", "recipient_opted_out")
    assert await notifications.unread_count(db, ann) == 1


async def test_us048_ac9_opting_out_while_an_email_is_queued_skips_it(db: Database) -> None:
    ann, ben = await people(db)
    await deliver(db, follow(ben, ann))
    assert [job["status"] for job in await jobs(db)] == ["pending"]
    sender = FakeSender()

    await set_follow_email(db, str(ann), False)
    await dispatcher(db, sender, Clock()).dispatch_once()

    assert sender.sent == []
    (job,) = await jobs(db)
    assert (job["status"], job["skip_reason"]) == ("skipped", "recipient_opted_out")


async def test_us048_ac9_turning_it_back_on_affects_only_later_follows(db: Database) -> None:
    ann, ben = await people(db)
    cat = uuid.uuid4()
    await deliver(db, registered(cat, "cat"))
    await set_follow_email(db, str(ann), False)
    await deliver(db, follow(ben, ann))
    sender, clock = FakeSender(), Clock()
    await dispatcher(db, sender, clock).dispatch_once()

    await set_follow_email(db, str(ann), True)
    await deliver(db, follow(cat, ann))
    await dispatcher(db, sender, clock).dispatch_once()

    assert [message.recipient for message in sender.sent] == ["ann@example.com"]
    statuses = {job["_id"]: (job["status"], job.get("skip_reason")) for job in await jobs(db)}
    assert statuses == {
        follow_job_id(str(ann), str(ben)): ("skipped", "recipient_opted_out"),
        follow_job_id(str(ann), str(cat)): ("sent", None),
    }


async def test_us048_ac9_one_users_choice_does_not_affect_another(db: Database) -> None:
    ann, ben = await people(db)

    await set_follow_email(db, str(ben), False)

    assert await follow_email_enabled(db, str(ann)) is True
    assert await follow_email_enabled(db, str(ben)) is False


async def test_deletion_forgets_the_email_preference(db: Database) -> None:
    ann, _ = await people(db)
    await set_follow_email(db, str(ann), False)

    await deliver(db, deleted(ann))

    assert await db[EMAIL_PREFERENCES].find_one({"_id": str(ann)}) is None
