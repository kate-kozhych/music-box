from __future__ import annotations

import asyncio
import contextlib
import logging
import time
import uuid
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from pymongo import ReturnDocument

from notifier.channels.email import (
    EmailDeliveryError,
    EmailSender,
    PermanentEmailError,
    TransientEmailError,
)
from notifier.db import EMAIL_JOBS, NOTIFICATIONS, Database
from notifier.emails.contacts import get_contact
from notifier.emails.jobs import FAILED, PENDING, SENDING, SENT, SKIPPED
from notifier.emails.message import follow_email
from notifier.emails.preferences import follow_email_enabled
from notifier.snapshots import STATUS_ACTIVE, get_many

log = logging.getLogger(__name__)

Clock = Callable[[], datetime]
Sleep = Callable[[float], Awaitable[None]]
DispatcherState = Literal["idle", "running", "stopped"]

RECIPIENT_INACTIVE = "recipient_inactive"
RECIPIENT_OPTED_OUT = "recipient_opted_out"
NO_CONTACT = "no_contact"
RECIPIENT_NOT_ALLOWED = "recipient_not_allowed"
ACTOR_INACTIVE = "actor_inactive"
NOTIFICATION_MISSING = "notification_missing"
ACTOR_PROFILE_PENDING = "actor_profile_pending"
ATTEMPTS_EXHAUSTED = "attempts_exhausted"
UNEXPECTED_ERROR = "unexpected_error"


def utcnow() -> datetime:
    return datetime.now(UTC)


@dataclass(frozen=True, slots=True)
class DispatchPolicy:
    max_attempts: int = 5
    backoff_seconds: tuple[float, ...] = (60.0, 300.0, 900.0, 3600.0)
    lease_seconds: float = 120.0
    poll_seconds: float = 5.0
    min_interval_seconds: float = 1.0

    def backoff(self, attempts: int) -> timedelta:
        index = min(max(attempts, 1), len(self.backoff_seconds)) - 1
        return timedelta(seconds=self.backoff_seconds[index])


@dataclass(frozen=True, slots=True)
class EmailIdentity:
    sender: str
    allowed_recipients: frozenset[str]
    public_base_url: str


@dataclass(frozen=True, slots=True)
class SkipCheck:
    reason: str | None
    recipient: str | None = None
    actor: Mapping[str, Any] | None = None


class EmailDispatcher:
    def __init__(
        self,
        db: Database,
        sender: EmailSender,
        identity: EmailIdentity,
        *,
        policy: DispatchPolicy | None = None,
        clock: Clock = utcnow,
        sleep: Sleep = asyncio.sleep,
        monotonic: Callable[[], float] = time.monotonic,
    ) -> None:
        self._db = db
        self._sender = sender
        self._identity = identity
        self._policy = policy or DispatchPolicy()
        self._clock = clock
        self._sleep = sleep
        self._monotonic = monotonic
        self._last_send: float | None = None
        self._stopping = asyncio.Event()
        self._state: DispatcherState = "idle"

    @property
    def state(self) -> DispatcherState:
        return self._state

    def stop(self) -> None:
        self._stopping.set()

    async def run(self) -> None:
        self._state = "running"
        try:
            while not self._stopping.is_set():
                try:
                    handled = await self.dispatch_once()
                except asyncio.CancelledError:
                    raise
                except Exception:
                    log.warning("Email dispatcher iteration failed", exc_info=True)
                    handled = False
                if not handled:
                    await self._wait(self._policy.poll_seconds)
        finally:
            self._state = "stopped"

    async def dispatch_once(self) -> bool:
        job = await self.claim()
        if job is None:
            return False
        await self.process(job)
        return True

    async def claim(self) -> dict[str, Any] | None:
        now = self._clock()
        return await self._db[EMAIL_JOBS].find_one_and_update(
            {
                "$or": [
                    {"status": PENDING, "next_attempt_at": {"$lte": now}},
                    {"status": SENDING, "lease_until": {"$lte": now}},
                ]
            },
            {
                "$set": {
                    "status": SENDING,
                    "lease_until": now + timedelta(seconds=self._policy.lease_seconds),
                    "lease_token": uuid.uuid4().hex,
                    "updated_at": now,
                },
                "$inc": {"attempts": 1},
            },
            sort=[("next_attempt_at", 1), ("_id", 1)],
            return_document=ReturnDocument.AFTER,
        )

    async def process(self, job: Mapping[str, Any]) -> None:
        if job["attempts"] > self._policy.max_attempts:
            await self._finish(job, FAILED, error_code=ATTEMPTS_EXHAUSTED)
            return
        check = await self.check(job)
        if check.reason == ACTOR_PROFILE_PENDING:
            await self._retry_or_fail(job, TransientEmailError(ACTOR_PROFILE_PENDING))
            return
        if check.reason is not None:
            await self._finish(job, SKIPPED, skip_reason=check.reason)
            return
        if check.recipient is None or check.actor is None:
            return
        message = follow_email(
            sender=self._identity.sender,
            recipient=check.recipient,
            actor=check.actor,
            public_base_url=self._identity.public_base_url,
        )
        await self._pace()
        try:
            message_id = await self._sender.send(message)
        except PermanentEmailError as error:
            self._log_failure(job, error, permanent=True)
            await self._finish(job, FAILED, error_code=error.code)
        except TransientEmailError as error:
            self._log_failure(job, error, permanent=False)
            await self._retry_or_fail(job, error)
        except Exception:
            log.warning(
                "Email sender raised unexpectedly",
                extra={"job_id": job["_id"], "attempt": job["attempts"]},
            )
            await self._retry_or_fail(job, TransientEmailError(UNEXPECTED_ERROR))
        else:
            await self._finish(job, SENT, provider_message_id=message_id)
            log.info(
                "Email accepted by the SMTP server",
                extra={"job_id": job["_id"], "attempt": job["attempts"]},
            )

    async def check(self, job: Mapping[str, Any]) -> SkipCheck:
        recipient_id, actor_id = job["recipient_id"], job["actor_id"]
        users = await get_many(self._db, (recipient_id, actor_id))
        recipient = users.get(recipient_id)
        if recipient is None or recipient.get("status") != STATUS_ACTIVE:
            return SkipCheck(RECIPIENT_INACTIVE)
        if not await follow_email_enabled(self._db, recipient_id):
            return SkipCheck(RECIPIENT_OPTED_OUT)
        contact = await get_contact(self._db, recipient_id)
        if contact is None or not contact.get("email"):
            return SkipCheck(NO_CONTACT)
        address = str(contact["email"])
        if address.strip().casefold() not in self._identity.allowed_recipients:
            return SkipCheck(RECIPIENT_NOT_ALLOWED)
        actor = users.get(actor_id)
        if actor is None or actor.get("status") != STATUS_ACTIVE:
            return SkipCheck(ACTOR_INACTIVE)
        if not actor.get("username"):
            return SkipCheck(ACTOR_PROFILE_PENDING)
        notification = await self._db[NOTIFICATIONS].find_one(
            {"dedupe_key": job["notification_key"]}, {"_id": 1}
        )
        if notification is None:
            return SkipCheck(NOTIFICATION_MISSING)
        return SkipCheck(None, recipient=address, actor=actor)

    async def _retry_or_fail(self, job: Mapping[str, Any], error: EmailDeliveryError) -> None:
        attempts = int(job["attempts"])
        if attempts >= self._policy.max_attempts:
            await self._finish(job, FAILED, error_code=error.code)
            return
        now = self._clock()
        await self._db[EMAIL_JOBS].update_one(
            {"_id": job["_id"], "lease_token": job["lease_token"], "status": SENDING},
            {
                "$set": {
                    "status": PENDING,
                    "next_attempt_at": now + self._policy.backoff(attempts),
                    "lease_until": None,
                    "lease_token": None,
                    "error_code": error.code,
                    "updated_at": now,
                }
            },
        )

    async def _finish(self, job: Mapping[str, Any], status: str, **fields: Any) -> None:
        now = self._clock()
        await self._db[EMAIL_JOBS].update_one(
            {"_id": job["_id"], "lease_token": job["lease_token"], "status": SENDING},
            {
                "$set": {
                    "status": status,
                    "lease_until": None,
                    "lease_token": None,
                    "finished_at": now,
                    "updated_at": now,
                    **fields,
                }
            },
        )
        if status == SKIPPED:
            log.info(
                "Email skipped",
                extra={"job_id": job["_id"], "skip_reason": fields.get("skip_reason")},
            )

    async def _pace(self) -> None:
        interval = self._policy.min_interval_seconds
        if self._last_send is not None and interval > 0:
            remaining = self._last_send + interval - self._monotonic()
            if remaining > 0:
                await self._sleep(remaining)
        self._last_send = self._monotonic()

    def _log_failure(
        self, job: Mapping[str, Any], error: EmailDeliveryError, *, permanent: bool
    ) -> None:
        log.warning(
            "Email sending failed permanently" if permanent else "Email sending failed; will retry",
            extra={
                "job_id": job["_id"],
                "attempt": job["attempts"],
                "error_class": error.error_class,
                "smtp_code": error.reply_code,
            },
        )

    async def _wait(self, seconds: float) -> None:
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(self._stopping.wait(), timeout=seconds)
