from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel, Field, StrictBool

from musicbox_common.auth import Principal
from musicbox_common.pagination import MAX_LIMIT, Cursor, parse_limit
from notifier import notifications, snapshots
from notifier.auth import current_principal
from notifier.db import Database
from notifier.emails import preferences

router = APIRouter(prefix="/api/v1/notifications", tags=["notifications"])


class Actor(BaseModel):
    user_id: str
    username: str | None = Field(None, description="null while the user projection is catching up")
    display_name: str | None = None
    avatar_url: str | None = None


class Target(BaseModel):
    type: str
    id: str
    parent_type: str | None = None
    parent_id: str | None = None
    excerpt: str | None = None


class Notification(BaseModel):
    id: str
    type: str
    actor: Actor
    target: Target
    created_at: datetime
    read: bool


class NotificationPage(BaseModel):
    items: list[Notification]
    next_cursor: str | None = None


class UnreadCount(BaseModel):
    count: int


class EmailPreferences(BaseModel):
    follow_email_enabled: StrictBool = Field(
        description="Email me when someone follows me. Default true; the email is sent only "
        "while the operator has enabled the email channel"
    )


def _database(request: Request) -> Database:
    database: Database = request.app.state.database
    return database


async def _request_time() -> datetime:
    return datetime.now(UTC)


@router.get(
    "",
    response_model=NotificationPage,
    summary="List my notifications, newest first",
)
async def list_notifications(
    request: Request,
    principal: Annotated[Principal, Depends(current_principal)],
    limit: Annotated[str | None, Query(description=f"1-{MAX_LIMIT}, default 20")] = None,
    cursor: Annotated[str | None, Query(description="next_cursor from the previous page")] = None,
) -> NotificationPage:
    db = _database(request)
    page = await notifications.list_for_recipient(
        db,
        principal.user_id,
        limit=parse_limit(limit),
        cursor=Cursor.decode(cursor) if cursor else None,
    )
    actors = await snapshots.get_many(db, (doc["actor_id"] for doc in page.documents))
    return NotificationPage(
        items=[_serialise(doc, actors) for doc in page.documents],
        next_cursor=page.next_cursor,
    )


@router.get(
    "/unread-count",
    response_model=UnreadCount,
    summary="How many of my notifications are unread",
)
async def unread_count(
    request: Request,
    principal: Annotated[Principal, Depends(current_principal)],
) -> UnreadCount:
    return UnreadCount(
        count=await notifications.unread_count(_database(request), principal.user_id)
    )


@router.get(
    "/email-preferences",
    response_model=EmailPreferences,
    summary="My email preferences",
)
async def get_email_preferences(
    request: Request,
    principal: Annotated[Principal, Depends(current_principal)],
) -> EmailPreferences:
    return EmailPreferences(
        follow_email_enabled=await preferences.follow_email_enabled(
            _database(request), str(principal.user_id)
        )
    )


@router.put(
    "/email-preferences",
    response_model=EmailPreferences,
    summary="Change my email preferences; affects only emails not yet sent",
)
async def put_email_preferences(
    request: Request,
    body: EmailPreferences,
    principal: Annotated[Principal, Depends(current_principal)],
) -> EmailPreferences:
    return EmailPreferences(
        follow_email_enabled=await preferences.set_follow_email(
            _database(request), str(principal.user_id), body.follow_email_enabled
        )
    )


@router.post(
    "/read-all",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Mark every notification that exists now as read",
)
async def mark_all_read(
    request: Request,
    requested_at: Annotated[datetime, Depends(_request_time)],
    principal: Annotated[Principal, Depends(current_principal)],
) -> None:
    await notifications.mark_all_read(_database(request), principal.user_id, requested_at)


@router.post(
    "/{notification_id}/read",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Mark one of my notifications as read",
)
async def mark_read(
    request: Request,
    notification_id: str,
    principal: Annotated[Principal, Depends(current_principal)],
) -> None:
    await notifications.mark_read(_database(request), principal.user_id, notification_id)


def _serialise(doc: dict[str, Any], actors: dict[str, Any]) -> Notification:
    return Notification(
        id=str(doc["_id"]),
        type=doc["type"],
        actor=Actor(**snapshots.as_actor(doc["actor_id"], actors.get(doc["actor_id"]))),
        target=Target(**doc["target"]),
        created_at=notifications.normalise_created_at(doc),
        read=doc.get("read_at") is not None,
    )
