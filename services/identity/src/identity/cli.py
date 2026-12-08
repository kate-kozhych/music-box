from __future__ import annotations

import argparse
import asyncio
import logging
import sys

from pydantic import EmailStr, TypeAdapter, ValidationError

from identity.accounts.model import password_problem
from identity.administration.benchmark import BenchmarkTargetError, generate_d1_accounts
from identity.administration.contacts import publish_email_contacts
from identity.administration.demo import seed_demo_accounts
from identity.administration.handlers import bootstrap_admin
from identity.bootstrap import build_container
from identity.sessions.signer import load_or_create_signing_key
from identity.settings import Settings
from musicbox_common.benchmark import D1Spec
from musicbox_common.errors import AppError
from musicbox_common.logging import configure

log = logging.getLogger("identity.cli")


async def _bootstrap_admin(settings: Settings) -> int:
    if not (settings.admin_username and settings.admin_email and settings.admin_password):
        log.info("IDENTITY_ADMIN_* not set; skipping admin bootstrap")
        return 0
    try:
        email = str(TypeAdapter(EmailStr).validate_python(settings.admin_email))
    except ValidationError:
        log.error("IDENTITY_ADMIN_EMAIL is not a valid email address")
        return 2
    container = build_container(settings)
    try:
        async with container.uow() as uow:
            created = await bootstrap_admin(
                settings.admin_username,
                email,
                settings.admin_password.get_secret_value(),
                uow,
                container.hasher,
                container.clock,
            )
    except AppError as error:
        log.error(
            "Admin bootstrap failed",
            extra={"code": error.code.value, "errors": [e.as_dict() for e in error.errors]},
        )
        return 2
    finally:
        await container.aclose()
    log.info(
        "Admin bootstrap done",
        extra={"admin_created": created, "username": settings.admin_username},
    )
    return 0


async def _seed_demo(settings: Settings) -> int:
    password = settings.demo_password.get_secret_value()
    if problem := password_problem(password):
        log.error("IDENTITY_DEMO_PASSWORD breaks the password policy", extra={"problem": problem})
        return 2
    container = build_container(settings)
    try:
        async with container.uow() as uow:
            report = await seed_demo_accounts(password, uow, container.hasher, container.clock)
    finally:
        await container.aclose()
    if report.conflicts:
        log.error(
            "Demo usernames or emails belong to other accounts; nothing was created",
            extra={"conflicts": report.conflicts},
        )
        return 2
    log.info(
        "Demo accounts ready",
        extra={"created_count": len(report.created), "existing_count": len(report.existing)},
    )
    return 0


async def _publish_email_contacts(settings: Settings) -> int:
    container = build_container(settings)
    try:
        async with container.uow() as uow:
            published = await publish_email_contacts(uow)
    finally:
        await container.aclose()
    log.info("Email contact events queued", extra={"published_count": published})
    return 0


async def _generate_d1(settings: Settings, scale: float) -> int:
    container = build_container(settings)
    try:
        password_hash = await container.hasher.hash(settings.d1_password.get_secret_value())
        async with container.session_factory() as session:
            report = await generate_d1_accounts(session, D1Spec().scaled(scale), password_hash)
    except BenchmarkTargetError as error:
        log.error("D-1 generation refused", extra={"reason": str(error)})
        return 2
    finally:
        await container.aclose()
    log.info(
        "D-1 accounts ready",
        extra={"created_count": report.created, "existing_count": report.existing},
    )
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="identity")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("bootstrap-admin", help="Create the first ADMIN account if it doesn't exist")
    sub.add_parser("seed-demo", help="Create the documented demo accounts that don't exist")
    d1 = sub.add_parser(
        "generate-d1", help="Write the synthetic D-1 benchmark accounts (no events)"
    )
    d1.add_argument("--scale", type=float, default=1.0)
    d1.add_argument("--benchmark-stack", action="store_true", required=True)
    sub.add_parser(
        "publish-email-contacts",
        help="Queue the private email contact event for live accounts that have none (idempotent)",
    )
    sub.add_parser("generate-keys", help="Create the Ed25519 signing key if it doesn't exist")
    args = parser.parse_args(argv)

    settings = Settings()
    configure("identity-cli", settings.log_level)
    if args.command == "generate-keys":
        key = load_or_create_signing_key(settings.keys_dir)
        log.info("Signing key ready", extra={"kid": key.kid})
        return 0
    if args.command == "generate-d1":
        return asyncio.run(_generate_d1(settings, args.scale))
    if args.command == "publish-email-contacts":
        return asyncio.run(_publish_email_contacts(settings))
    if args.command == "seed-demo":
        return asyncio.run(_seed_demo(settings))
    return asyncio.run(_bootstrap_admin(settings))


if __name__ == "__main__":
    sys.exit(main())
