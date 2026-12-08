from __future__ import annotations

from collections.abc import Mapping
from typing import Any
from urllib.parse import quote

from notifier.channels.email import OutgoingEmail


def follow_email(
    *, sender: str, recipient: str, actor: Mapping[str, Any], public_base_url: str
) -> OutgoingEmail:
    username = str(actor["username"])
    display_name = str(actor.get("display_name") or username)
    profile = f"{public_base_url}/u/{quote(username)}"
    return OutgoingEmail(
        sender=sender,
        recipient=recipient,
        subject=f"{display_name} (@{username}) started following you",
        body=(
            f"{display_name} (@{username}) started following you on musicbox.\n\n"
            f"See their profile: {profile}\n\n"
            "You get this email because new-follower emails are switched on for this "
            "musicbox demonstration account.\n"
        ),
    )
