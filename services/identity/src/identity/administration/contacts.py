from __future__ import annotations

from identity.accounts.handlers import publish_contact
from identity.accounts.ports import AccountsUnitOfWork


async def publish_email_contacts(uow: AccountsUnitOfWork) -> int:
    accounts = await uow.accounts.live_without_contact_event()
    for account in accounts:
        publish_contact(account, uow)
    await uow.commit()
    return len(accounts)
