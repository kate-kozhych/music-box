from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from identity.accounts.model import Account, AccountStatus
from musicbox_common.auth import Role
from musicbox_common.benchmark import (
    D1_USERNAME_PREFIX,
    D1Spec,
    d1_email,
    d1_moment,
    d1_random,
    d1_user_id,
    d1_username,
)


class BenchmarkTargetError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class D1AccountsReport:
    created: int
    existing: int


async def generate_d1_accounts(
    session: AsyncSession, spec: D1Spec, password_hash: str
) -> D1AccountsReport:
    await _ensure_benchmark_only(session)
    existing = await _count(
        session, Account.username.startswith(D1_USERNAME_PREFIX, autoescape=True)
    )
    if existing == spec.users:
        return D1AccountsReport(created=0, existing=existing)
    if existing:
        raise BenchmarkTargetError(
            f"Found {existing} of {spec.users} D-1 accounts. Recreate the benchmark project."
        )
    rng = d1_random("identity.accounts")
    rows = []
    for number in range(1, spec.users + 1):
        joined = d1_moment(rng)
        rows.append(
            {
                "id": d1_user_id(number),
                "username": d1_username(number),
                "email": d1_email(number),
                "password_hash": password_hash,
                "display_name": f"D-1 user {number:04d}",
                "bio": "Synthetic benchmark account (D-1).",
                "role": Role.USER.value,
                "status": AccountStatus.ACTIVE.value,
                "profile_version": 1,
                "created_at": joined,
                "updated_at": joined,
            }
        )
    await session.execute(insert(Account), rows)
    await session.commit()
    return D1AccountsReport(created=len(rows), existing=0)


async def _ensure_benchmark_only(session: AsyncSession) -> None:
    others = await _count(
        session,
        ~Account.username.startswith(D1_USERNAME_PREFIX, autoescape=True),
        Account.role != Role.ADMIN.value,
    )
    if others:
        raise BenchmarkTargetError(
            f"The database holds {others} non-benchmark user accounts. "
            "D-1 runs only in a separate, empty Compose project."
        )


async def _count(session: AsyncSession, *conditions: object) -> int:
    statement = select(func.count()).select_from(Account).where(*conditions)  # type: ignore[arg-type]
    return int(await session.scalar(statement) or 0)
