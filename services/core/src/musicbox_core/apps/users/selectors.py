from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from django.db.models import Case, IntegerField, Q, QuerySet, Value, When

from musicbox_common.auth import Principal
from musicbox_common.errors import FieldError, not_found, validation_failed
from musicbox_core.apps.users.models import UserProfile, UserStatus

SEARCH_MIN_QUERY = 2
SEARCH_MAX_QUERY = 50
SEARCH_DEFAULT_SIZE = 20
SEARCH_MAX_SIZE = 20
SEARCH_MAX_PAGE = 1000

EXACT_USERNAME = 0
USERNAME_PREFIX = 1
DISPLAY_NAME_PREFIX = 2


@dataclass(frozen=True, slots=True)
class UserSearchPage:
    items: Sequence[UserProfile]
    page: int
    size: int
    total: int


def visible_profile(username: str, viewer: Principal | None) -> UserProfile:
    profile = UserProfile.objects.filter(username=username.lower()).first()
    if profile is None or profile.status == UserStatus.DELETED:
        raise not_found("User not found.")
    if profile.status == UserStatus.BLOCKED and not (viewer and viewer.is_admin):
        raise not_found("User not found.")
    return profile


def visible_statuses(viewer: Principal | None) -> tuple[str, ...]:
    if viewer is not None and viewer.is_admin:
        return (UserStatus.ACTIVE, UserStatus.BLOCKED)
    return (UserStatus.ACTIVE,)


def validate_search_query(raw: str | None) -> str:
    query = (raw or "").strip()
    if not SEARCH_MIN_QUERY <= len(query) <= SEARCH_MAX_QUERY:
        raise validation_failed(
            [
                FieldError(
                    "q",
                    "out_of_range",
                    f"q must be between {SEARCH_MIN_QUERY} and {SEARCH_MAX_QUERY} characters.",
                )
            ]
        )
    return query


def parse_search_page(raw: str | None) -> int:
    return _bounded_int(raw, "page", default=1, maximum=SEARCH_MAX_PAGE)


def parse_search_size(raw: str | None) -> int:
    return _bounded_int(raw, "size", default=SEARCH_DEFAULT_SIZE, maximum=SEARCH_MAX_SIZE)


def _bounded_int(raw: str | None, field: str, *, default: int, maximum: int) -> int:
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError:
        value = 0
    if not 1 <= value <= maximum:
        raise validation_failed(
            [FieldError(field, "out_of_range", f"{field} must be between 1 and {maximum}.")]
        )
    return value


def matching_users(query: str, viewer: Principal | None) -> QuerySet[UserProfile]:
    username = query.lower()
    return (
        UserProfile.objects.filter(status__in=visible_statuses(viewer))
        .filter(Q(username__istartswith=username) | Q(display_name__istartswith=query))
        .annotate(
            match_rank=Case(
                When(username=username, then=Value(EXACT_USERNAME)),
                When(username__istartswith=username, then=Value(USERNAME_PREFIX)),
                default=Value(DISPLAY_NAME_PREFIX),
                output_field=IntegerField(),
            )
        )
        .order_by("match_rank", "username")
    )


def search_users(query: str, viewer: Principal | None, *, page: int, size: int) -> UserSearchPage:
    matches = matching_users(query, viewer)
    total = matches.count()
    offset = (page - 1) * size
    items = list(matches[offset : offset + size]) if offset < total else []
    return UserSearchPage(items=items, page=page, size=size, total=total)
