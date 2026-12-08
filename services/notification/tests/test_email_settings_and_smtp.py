from __future__ import annotations

import asyncio
import base64
import ipaddress
import logging
import ssl
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID
from pydantic import SecretStr

from notifier import app as app_module
from notifier.channels.email import OutgoingEmail, PermanentEmailError, TransientEmailError
from notifier.channels.ses_smtp import SesSmtpSender, classify_reply, provider_message_id
from notifier.settings import EmailSettingsError, SesSmtpConfig, Settings, TlsMode

HOST = "127.0.0.1"
USERNAME = "stub-smtp-user"
PASSWORD = "stub-smtp-password-never-logged"
MESSAGE = OutgoingEmail(
    sender="musicbox <no-reply@example.com>",
    recipient="ann@example.com",
    subject="Ben (@ben) started following you",
    body="Ben (@ben) started following you on musicbox.\n\nhttp://localhost:8080/u/ben\n",
)
BASE = {"mongo_url": "mongodb://mongo", "redis_auth_url": "redis://redis", "amqp_url": "amqp://x"}
COMPLETE = {
    "email_enabled": True,
    "ses_region": "eu-central-1",
    "ses_smtp_username": USERNAME,
    "ses_smtp_password": PASSWORD,
    "email_from": "musicbox <no-reply@example.com>",
    "email_allowed_recipients": "Ann@Example.com, ben@example.com ,",
}


def settings(**values: object) -> Settings:
    return Settings(**{**BASE, **values})  # type: ignore[arg-type]


def test_the_email_channel_is_off_by_default_and_needs_no_ses_settings() -> None:
    assert settings().email_channel() is None


def test_create_app_without_the_email_channel_starts_no_dispatcher() -> None:
    application = app_module.create_app(settings(consumers_enabled=False))

    assert application.state.email_dispatcher is None


def test_an_enabled_channel_resolves_the_regional_ses_endpoint() -> None:
    config = settings(**COMPLETE).email_channel()

    assert config is not None
    assert (config.smtp.host, config.smtp.port, config.smtp.tls_mode) == (
        "email-smtp.eu-central-1.amazonaws.com",
        587,
        "starttls",
    )
    assert config.allowed_recipients == frozenset({"ann@example.com", "ben@example.com"})


@pytest.mark.parametrize(
    ("missing", "variable"),
    [
        ("ses_region", "NOTIF_SES_REGION"),
        ("ses_smtp_username", "NOTIF_SES_SMTP_USERNAME"),
        ("ses_smtp_password", "NOTIF_SES_SMTP_PASSWORD"),
        ("email_from", "NOTIF_EMAIL_FROM"),
        ("email_allowed_recipients", "NOTIF_EMAIL_ALLOWED_RECIPIENTS"),
    ],
)
def test_an_enabled_channel_fails_fast_naming_only_the_missing_variable(
    missing: str, variable: str
) -> None:
    values = {**COMPLETE, missing: " , " if missing == "email_allowed_recipients" else ""}

    with pytest.raises(EmailSettingsError) as raised:
        app_module.create_app(settings(**values))

    assert raised.value.missing == [variable]
    assert PASSWORD not in str(raised.value)
    assert USERNAME not in str(raised.value)


@pytest.mark.parametrize(
    ("code", "kind"),
    [
        (421, TransientEmailError),
        (451, TransientEmailError),
        (454, TransientEmailError),
        (535, PermanentEmailError),
        (550, PermanentEmailError),
        (554, PermanentEmailError),
    ],
)
def test_smtp_replies_map_to_transient_or_permanent_errors(code: int, kind: type) -> None:
    error = classify_reply(code, "smtp_error")

    assert type(error) is kind
    assert error.code == f"smtp_{code}"


def test_the_ses_message_id_is_read_from_the_data_reply() -> None:
    assert provider_message_id(b"Ok 0100019a-abc-000000") == "0100019a-abc-000000"
    assert provider_message_id("2.0.0 queued") is None


@dataclass
class Certificate:
    cert: Path
    key: Path
    pem: str


@pytest.fixture(scope="module")
def certificate(tmp_path_factory: pytest.TempPathFactory) -> Certificate:
    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "stub smtp")])
    now = datetime.now(UTC)
    cert = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5))
        .not_valid_after(now + timedelta(days=1))
        .add_extension(
            x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address(HOST))]),
            critical=False,
        )
        .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
        .sign(key, hashes.SHA256())
    )
    folder = tmp_path_factory.mktemp("smtp-tls")
    pem = cert.public_bytes(serialization.Encoding.PEM).decode()
    (folder / "cert.pem").write_text(pem)
    (folder / "key.pem").write_bytes(
        key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    return Certificate(folder / "cert.pem", folder / "key.pem", pem)


@dataclass
class StubSmtp:
    server_tls: ssl.SSLContext
    implicit_tls: bool
    replies: dict[str, str] = field(default_factory=dict)
    silent: bool = False
    logins: list[tuple[str, str]] = field(default_factory=list)
    messages: list[bytes] = field(default_factory=list)
    tls_used: list[bool] = field(default_factory=list)

    async def handle(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        if self.silent:
            await asyncio.sleep(1)
            writer.close()
            return
        secure = self.implicit_tls

        async def say(line: str) -> None:
            writer.write(f"{line}\r\n".encode())
            await writer.drain()

        await say("220 stub ESMTP")
        while line := await reader.readline():
            verb, _, argument = line.decode().strip().partition(" ")
            verb = verb.upper()
            if verb in {"EHLO", "HELO"}:
                await say("250-stub" if secure else "250-stub\r\n250-STARTTLS")
                await say("250 AUTH PLAIN")
            elif verb == "STARTTLS":
                await say("220 ready for TLS")
                await writer.start_tls(self.server_tls)
                secure = True
            elif verb == "AUTH":
                _, _, encoded = argument.partition(" ")
                _, user, password = base64.b64decode(encoded).decode().split("\0")
                self.logins.append((user, password))
                await say(self.replies.get("AUTH", "235 Authentication successful"))
            elif verb in {"MAIL", "RCPT"}:
                await say(self.replies.get(verb, "250 Ok"))
            elif verb == "DATA":
                await say("354 End data with <CR><LF>.<CR><LF>")
                body = b""
                while (chunk := await reader.readline()) != b".\r\n":
                    body += chunk
                self.messages.append(body)
                self.tls_used.append(secure)
                await say(self.replies.get("DATA", "250 Ok 0100019a-stub-000000"))
            elif verb == "QUIT":
                await say("221 Bye")
                break
            else:
                await say("502 not implemented")
        writer.close()


@asynccontextmanager
async def stub_server(
    certificate: Certificate, mode: TlsMode, **options: object
) -> AsyncIterator[tuple[StubSmtp, int]]:
    server_tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    server_tls.load_cert_chain(certificate.cert, certificate.key)
    stub = StubSmtp(server_tls=server_tls, implicit_tls=mode == "tls", **options)  # type: ignore[arg-type]
    server = await asyncio.start_server(
        stub.handle, HOST, 0, ssl=server_tls if mode == "tls" else None
    )
    port = server.sockets[0].getsockname()[1]
    async with server:
        yield stub, port


def sender(
    certificate: Certificate | None, port: int, mode: TlsMode, timeout: float = 5.0
) -> SesSmtpSender:
    config = SesSmtpConfig(
        host=HOST,
        port=port,
        tls_mode=mode,
        username=SecretStr(USERNAME),
        password=SecretStr(PASSWORD),
        timeout_seconds=timeout,
    )
    trust = ssl.create_default_context(cadata=certificate.pem) if certificate else None
    return SesSmtpSender(config, tls_context=trust)


@pytest.mark.parametrize("mode", ["starttls", "tls"])
async def test_the_adapter_authenticates_over_tls_and_returns_the_message_id(
    certificate: Certificate, mode: TlsMode
) -> None:
    async with stub_server(certificate, mode) as (stub, port):
        message_id = await sender(certificate, port, mode).send(MESSAGE)

    assert message_id == "0100019a-stub-000000"
    assert stub.logins == [(USERNAME, PASSWORD)]
    assert stub.tls_used == [True]
    (raw,) = stub.messages
    assert b"Subject: Ben (@ben) started following you" in raw
    assert b"To: ann@example.com" in raw
    assert b"http://localhost:8080/u/ben" in raw
    assert b"Content-Type: text/plain" in raw


async def test_an_untrusted_certificate_is_a_transient_tls_error(
    certificate: Certificate,
) -> None:
    async with stub_server(certificate, "starttls") as (stub, port):
        with pytest.raises(TransientEmailError) as raised:
            await sender(None, port, "starttls").send(MESSAGE)

    assert raised.value.code == "tls_error"
    assert stub.logins == []


@pytest.mark.parametrize(
    ("replies", "kind", "code"),
    [
        ({"AUTH": "535 Authentication Credentials Invalid"}, PermanentEmailError, "smtp_535"),
        ({"MAIL": "421 Service unavailable"}, TransientEmailError, "smtp_421"),
        ({"RCPT": "554 Address blacklisted"}, PermanentEmailError, "smtp_554"),
        ({"DATA": "454 Throttling failure"}, TransientEmailError, "smtp_454"),
        ({"DATA": "554 Message rejected"}, PermanentEmailError, "smtp_554"),
    ],
)
async def test_rejections_become_classified_errors_without_leaking_details(
    certificate: Certificate,
    replies: dict[str, str],
    kind: type,
    code: str,
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.DEBUG)
    async with stub_server(certificate, "starttls", replies=replies) as (_, port):
        with pytest.raises(kind) as raised:
            await sender(certificate, port, "starttls").send(MESSAGE)

    assert raised.value.code == code
    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None or raised.value.__suppress_context__
    for text in (str(raised.value), caplog.text):
        assert PASSWORD not in text
        assert MESSAGE.recipient not in text


async def test_a_silent_server_is_a_transient_timeout(certificate: Certificate) -> None:
    async with stub_server(certificate, "starttls", silent=True) as (_, port):
        with pytest.raises(TransientEmailError) as raised:
            await sender(certificate, port, "starttls", timeout=0.3).send(MESSAGE)

    assert raised.value.code == "timeout"


async def test_a_refused_connection_is_transient() -> None:
    server = await asyncio.start_server(lambda reader, writer: None, HOST, 0)
    port = server.sockets[0].getsockname()[1]
    server.close()
    await server.wait_closed()

    with pytest.raises(TransientEmailError) as raised:
        await sender(None, port, "starttls").send(MESSAGE)

    assert raised.value.code == "connection_error"
