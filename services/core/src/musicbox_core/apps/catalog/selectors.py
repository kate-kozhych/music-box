from __future__ import annotations

import datetime as dt
import re
import uuid
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.db.models import F, QuerySet
from django.db.models.expressions import RawSQL

from musicbox_common.errors import AppError, ErrorCode, not_found
from musicbox_core.apps.catalog.models import Album, AlbumRatingStats, Artist
from musicbox_core.apps.catalog.ports import ReleaseGroupSummary
from musicbox_core.apps.catalog.provider import is_live
from musicbox_core.apps.catalog.search_text import normalise

MIN_QUERY = 2
MAX_QUERY = 100
NGRAM_TOKEN_SIZE = 2
WORDS = re.compile(r"\w+")
RATING_SCALE = 2
ARTIST_ALBUM_LIMIT = 100


@dataclass(frozen=True, slots=True)
class SearchHit:
    mbid: str
    title: str
    artist_credit: str
    primary_type: str
    year: int | None
    album: Album | None

    @property
    def imported(self) -> bool:
        return self.album is not None


@dataclass(frozen=True, slots=True)
class SearchResult:
    items: Sequence[SearchHit]
    page: int
    size: int
    total: int
    external_status: str


def boolean_query(raw: str) -> str:
    tokens = [t for t in WORDS.findall(normalise(raw)) if len(t) >= NGRAM_TOKEN_SIZE]
    return " ".join(f'+"{token}"' for token in tokens)


def local_search(query: str) -> QuerySet[Album]:
    tie_breakers = (F("first_release_date").desc(nulls_last=True), "title", "id")
    expression = boolean_query(query)
    if not expression:
        text = normalise(query)
        if not text:
            return Album.objects.none()
        return Album.objects.filter(search_text__contains=text).order_by(*tie_breakers)
    match = "MATCH (`album`.`search_text`) AGAINST (%s IN BOOLEAN MODE)"
    return (
        Album.objects.annotate(relevance=RawSQL(match, (expression,)))  # noqa: S611
        .filter(relevance__gt=0)
        .order_by("-relevance", *tie_breakers)
    )


def local_hit(album: Album) -> SearchHit:
    return SearchHit(
        mbid=album.mbid,
        title=album.title,
        artist_credit=album.artist_credit,
        primary_type=str(album.primary_type),
        year=album.first_release_date.year if album.first_release_date else None,
        album=album,
    )


def external_hit(summary: ReleaseGroupSummary) -> SearchHit:
    return SearchHit(
        mbid=summary.mbid,
        title=summary.title,
        artist_credit=summary.artist_credit,
        primary_type=str(summary.primary_type),
        year=summary.year,
        album=None,
    )


def extra_hits(local: QuerySet[Album], external: Iterable[ReleaseGroupSummary]) -> list[SearchHit]:
    by_mbid = {summary.mbid: summary for summary in external}
    if not by_mbid:
        return []
    matched = set(local.filter(mbid__in=by_mbid).values_list("mbid", flat=True))
    stored = {album.mbid: album for album in Album.objects.filter(mbid__in=by_mbid)}
    return [
        local_hit(stored[mbid]) if mbid in stored else external_hit(summary)
        for mbid, summary in by_mbid.items()
        if mbid not in matched
    ]


def album_detail_queryset() -> QuerySet[Album]:
    return Album.objects.prefetch_related("credits__artist", "genre_tags__genre").select_related(
        "rating_stats"
    )


def get_album(album_id: str) -> Album:
    try:
        parsed = uuid.UUID(album_id)
    except ValueError as exc:
        raise not_found("No such album.") from exc
    album = Album.objects.filter(id=parsed).first()
    if album is None:
        raise AppError(404, ErrorCode.UNKNOWN_ALBUM, "No such album.")
    return album


@dataclass(frozen=True, slots=True)
class ArtistDetail:
    artist: Artist
    albums: Sequence[Album]
    albums_truncated: bool


def get_artist(artist_id: str) -> Artist:
    try:
        parsed = uuid.UUID(artist_id)
    except ValueError as exc:
        raise not_found("No such artist.") from exc
    artist = Artist.objects.filter(id=parsed).first()
    if artist is None:
        raise AppError(404, ErrorCode.UNKNOWN_ARTIST, "No such artist.")
    return artist


def artist_albums(artist: Artist) -> QuerySet[Album]:
    return (
        Album.objects.filter(id__in=artist.credits.values("album_id"))
        .select_related("rating_stats")
        .order_by(F("first_release_date").asc(nulls_last=True), "title", "id")
    )


def artist_detail(artist_id: str) -> ArtistDetail:
    artist = get_artist(artist_id)
    albums = list(artist_albums(artist)[: ARTIST_ALBUM_LIMIT + 1])
    return ArtistDetail(
        artist=artist,
        albums=albums[:ARTIST_ALBUM_LIMIT],
        albums_truncated=len(albums) > ARTIST_ALBUM_LIMIT,
    )


def album_summary(album: Album) -> dict[str, Any]:
    return {
        "id": str(album.id),
        "mbid": album.mbid,
        "title": album.title,
        "artist_credit": album.artist_credit,
        "year": album.first_release_date.year if album.first_release_date else None,
        "type": str(album.primary_type),
        "cover_url": album.cover_url_250 if is_live() else None,
    }


def rating_stats(album: Album) -> dict[str, Any]:
    return rating_stats_payload(getattr(album, "rating_stats", None))


def rating_stats_payload(stats: AlbumRatingStats | None) -> dict[str, Any]:
    if stats is None or stats.rating_count == 0:
        return {"average": None, "count": 0, "distribution": [0] * 10}
    return {
        "average": average(stats),
        "count": stats.rating_count,
        "distribution": stats.distribution,
    }


def average(stats: AlbumRatingStats) -> float:
    exact = Decimal(stats.rating_sum) / (stats.rating_count * RATING_SCALE)
    return float(exact.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def release_date_payload(album: Album) -> tuple[str | None, str | None]:
    date: dt.date | None = album.first_release_date
    if date is None or album.date_precision is None:
        return None, None
    precision = str(album.date_precision)
    if precision == "YEAR":
        return f"{date.year:04d}", precision
    if precision == "MONTH":
        return f"{date.year:04d}-{date.month:02d}", precision
    return date.isoformat(), precision


__all__ = [
    "ARTIST_ALBUM_LIMIT",
    "MAX_QUERY",
    "MIN_QUERY",
    "ArtistDetail",
    "SearchHit",
    "SearchResult",
    "album_detail_queryset",
    "album_summary",
    "artist_albums",
    "artist_detail",
    "boolean_query",
    "extra_hits",
    "get_album",
    "get_artist",
    "local_hit",
    "local_search",
    "rating_stats",
    "rating_stats_payload",
    "release_date_payload",
]
