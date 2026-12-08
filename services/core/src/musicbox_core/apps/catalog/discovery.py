from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from django.db.models import F, FloatField, Q, QuerySet
from django.db.models.functions import Cast

from musicbox_common.errors import FieldError, validation_failed
from musicbox_core.apps.catalog.models import Album

POPULAR = "popular"
TOP_RATED = "top_rated"
SORTS = (POPULAR, TOP_RATED)


@dataclass(frozen=True, slots=True)
class AlbumPage:
    items: Sequence[Album]
    page: int
    size: int
    total: int


def parse_sort(raw: str | None) -> str:
    sort = POPULAR if raw is None else raw
    if sort not in SORTS:
        raise validation_failed(
            [FieldError("sort", "invalid_choice", "sort must be popular or top_rated.")]
        )
    return sort


def popular_albums(*, page: int, size: int) -> AlbumPage:
    rated, unrated = _rated(), _unrated()
    rated_total = rated.count()
    start = (page - 1) * size
    end = start + size
    items = list(rated[start:end])
    if len(items) < size:
        items += unrated[max(0, start - rated_total) : max(0, end - rated_total)]
    return AlbumPage(items, page, size, rated_total + unrated.count())


def discover_albums(sort: str, *, page: int, size: int) -> AlbumPage:
    if sort == TOP_RATED:
        return top_rated_albums(page=page, size=size)
    return popular_albums(page=page, size=size)


def top_rated_albums(*, page: int, size: int) -> AlbumPage:
    ranked = _top_rated()
    total = ranked.count()
    start = (page - 1) * size
    items = list(ranked[start : start + size]) if start < total else []
    return AlbumPage(items, page, size, total)


def _top_rated() -> QuerySet[Album]:
    exact_average = Cast("rating_stats__rating_sum", FloatField()) / F("rating_stats__rating_count")
    return (
        Album.objects.select_related("rating_stats")
        .filter(rating_stats__rating_count__gt=0)
        .annotate(exact_average=exact_average)
        .order_by("-exact_average", "-rating_stats__rating_count", "-rating_stats__album_id")
    )


def _rated() -> QuerySet[Album]:
    return (
        Album.objects.select_related("rating_stats")
        .filter(rating_stats__rating_count__gt=0)
        .order_by(
            "-rating_stats__rating_count", "-rating_stats__rating_sum", "-rating_stats__album_id"
        )
    )


def _unrated() -> QuerySet[Album]:
    return (
        Album.objects.select_related("rating_stats")
        .filter(Q(rating_stats__isnull=True) | Q(rating_stats__rating_count=0))
        .order_by(F("first_release_date").desc(nulls_last=True), "-id")
    )
