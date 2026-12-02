from __future__ import annotations

from dataclasses import dataclass, field

from identity.accounts.commands import RegisterAccount
from identity.accounts.handlers import publish_profile, register_account
from identity.accounts.ports import AccountsUnitOfWork, PasswordHasher
from identity.kernel.clock import Clock

DEMO_EMAIL_DOMAIN = "demo.musicbox.example.com"


@dataclass(frozen=True, slots=True)
class DemoAccount:
    username: str
    display_name: str
    bio: str

    @property
    def email(self) -> str:
        return f"{self.username}@{DEMO_EMAIL_DOMAIN}"


DEMO_ACCOUNTS: tuple[DemoAccount, ...] = (
    DemoAccount("demo_mira", "Mira (demo)", "Jazz and soul first, everything else second."),
    DemoAccount("demo_tomasz", "Tomasz (demo)", "Electronic music and long walks."),
    DemoAccount("demo_noor", "Noor (demo)", "Hip-hop head. Writes long reviews."),
    DemoAccount(
        "demo_jonas", "Jonas (demo)", "Krautrock, post-punk, anything with a motorik beat."
    ),
    DemoAccount("demo_amara", "Amara (demo)", "Afrobeat and highlife collector."),
    DemoAccount("demo_kenji", "Kenji (demo)", "Shibuya-kei and city pop."),
    DemoAccount("demo_sofia", "Sofia (demo)", "Logs every listen. Mostly private."),
    DemoAccount("demo_liam", "Liam (demo)", "Grunge kid who grew up."),
    DemoAccount("demo_zainab", "Zainab (demo)", "Neo-soul and R&B."),
    DemoAccount("demo_pavel", "Pavel (demo)", "Trip-hop and downtempo."),
    DemoAccount("demo_ines", "Inês (demo)", "Tropicália forever."),
    DemoAccount("demo_oskar", "Oskar (demo)", "New here. Following everyone."),
)


@dataclass(slots=True)
class DemoSeedReport:
    created: list[str] = field(default_factory=list)
    existing: list[str] = field(default_factory=list)
    conflicts: list[str] = field(default_factory=list)


async def seed_demo_accounts(
    password: str,
    uow: AccountsUnitOfWork,
    hasher: PasswordHasher,
    clock: Clock,
    accounts: tuple[DemoAccount, ...] = DEMO_ACCOUNTS,
) -> DemoSeedReport:
    report = DemoSeedReport()
    missing: list[DemoAccount] = []
    for demo in accounts:
        holder = await uow.accounts.find_live_by_username(demo.username)
        if holder is None:
            holder = await uow.accounts.find_live_by_email(demo.email)
        if holder is None:
            missing.append(demo)
        elif holder.username == demo.username and holder.email == demo.email:
            report.existing.append(demo.username)
        else:
            report.conflicts.append(demo.username)
    if report.conflicts:
        return report
    for demo in missing:
        account = await register_account(
            RegisterAccount(
                username=demo.username,
                email=demo.email,
                display_name=demo.display_name,
                password=password,
            ),
            uow,
            hasher,
            clock,
        )
        account.bio = demo.bio
        publish_profile(account, uow, clock)
        report.created.append(demo.username)
    await uow.commit()
    return report
