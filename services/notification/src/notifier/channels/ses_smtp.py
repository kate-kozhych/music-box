from __future__ import annotations

import asyncio
import re
import smtplib
import ssl
from datetime import UTC, datetime
from email.message import EmailMessage
from email.utils import format_datetime, make_msgid

from notifier.channels.email import (
    EmailDeliveryError,
    OutgoingEmail,
    PermanentEmailError,
    TransientEmailError,
)
from notifier.settings import SesSmtpConfig

ACCEPTED = 250
MESSAGE_ID = re.compile(r"\bOk\s+(\S+)", re.IGNORECASE)


def classify_reply(code: int, error_class: str) -> EmailDeliveryError:
    if 400 <= code < 500:
        return TransientEmailError(error_class, code)
    return PermanentEmailError(error_class, code)


def provider_message_id(reply: bytes | str) -> str | None:
    text = reply.decode("utf-8", "replace") if isinstance(reply, bytes) else reply
    match = MESSAGE_ID.search(text)
    return match.group(1) if match else None


def mime_message(message: OutgoingEmail) -> EmailMessage:
    mime = EmailMessage()
    mime["From"] = message.sender
    mime["To"] = message.recipient
    mime["Subject"] = message.subject
    mime["Date"] = format_datetime(datetime.now(UTC))
    mime["Message-ID"] = make_msgid(domain="musicbox.local")
    mime.set_content(message.body)
    return mime


class SesSmtpSender:
    def __init__(self, config: SesSmtpConfig, *, tls_context: ssl.SSLContext | None = None) -> None:
        self._config = config
        self._tls_context = tls_context or ssl.create_default_context()

    async def send(self, message: OutgoingEmail) -> str | None:
        return await asyncio.to_thread(self._send, message)

    def _connect(self) -> smtplib.SMTP:
        config = self._config
        if config.tls_mode == "tls":
            return smtplib.SMTP_SSL(
                config.host,
                config.port,
                timeout=config.timeout_seconds,
                context=self._tls_context,
            )
        client = smtplib.SMTP(config.host, config.port, timeout=config.timeout_seconds)
        client.ehlo()
        client.starttls(context=self._tls_context)
        client.ehlo()
        return client

    def _send(self, message: OutgoingEmail) -> str | None:
        try:
            client = self._connect()
        except smtplib.SMTPResponseException as exc:
            raise classify_reply(exc.smtp_code, "connect_rejected") from None
        except (OSError, smtplib.SMTPException) as exc:
            raise TransientEmailError(_network_class(exc)) from None
        try:
            client.set_debuglevel(0)
            return self._deliver(client, message)
        finally:
            try:
                client.quit()
            except (OSError, smtplib.SMTPException):
                client.close()

    def _deliver(self, client: smtplib.SMTP, message: OutgoingEmail) -> str | None:
        config = self._config
        try:
            client.login(config.username.get_secret_value(), config.password.get_secret_value())
            code, _ = client.mail(message.sender)
            if code != ACCEPTED:
                raise classify_reply(code, "sender_rejected")
            code, _ = client.rcpt(message.recipient)
            if code not in (ACCEPTED, 251):
                raise classify_reply(code, "recipient_rejected")
            code, reply = client.data(mime_message(message).as_bytes())
            if code != ACCEPTED:
                raise classify_reply(code, "message_rejected")
        except smtplib.SMTPAuthenticationError as exc:
            raise classify_reply(exc.smtp_code, "authentication_failed") from None
        except smtplib.SMTPResponseException as exc:
            raise classify_reply(exc.smtp_code, "smtp_error") from None
        except (OSError, smtplib.SMTPException) as exc:
            raise TransientEmailError(_network_class(exc)) from None
        return provider_message_id(reply)


def _network_class(exc: BaseException) -> str:
    causes = _chain(exc)
    if any(isinstance(cause, TimeoutError) for cause in causes):
        return "timeout"
    if any(isinstance(cause, ssl.SSLError) for cause in causes):
        return "tls_error"
    if isinstance(exc, smtplib.SMTPServerDisconnected):
        return "disconnected"
    return "connection_error"


def _chain(exc: BaseException) -> list[BaseException]:
    chain: list[BaseException] = []
    current: BaseException | None = exc
    while current is not None and current not in chain:
        chain.append(current)
        current = current.__cause__ or current.__context__
    return chain
