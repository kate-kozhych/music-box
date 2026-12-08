from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True, slots=True)
class OutgoingEmail:
    sender: str
    recipient: str
    subject: str
    body: str


class EmailDeliveryError(Exception):
    def __init__(self, error_class: str, reply_code: int | None = None) -> None:
        self.error_class = error_class
        self.reply_code = reply_code
        super().__init__(error_class if reply_code is None else f"{error_class} ({reply_code})")

    @property
    def code(self) -> str:
        return self.error_class if self.reply_code is None else f"smtp_{self.reply_code}"


class TransientEmailError(EmailDeliveryError):
    pass


class PermanentEmailError(EmailDeliveryError):
    pass


class EmailSender(Protocol):
    async def send(self, message: OutgoingEmail) -> str | None: ...
