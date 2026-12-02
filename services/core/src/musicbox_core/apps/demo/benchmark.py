from __future__ import annotations

import datetime as dt
import random
import uuid
from collections import Counter
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, field
from itertools import islice
from typing import Any

from django.db import connection, transaction
from django.db.models import Model, Q

from musicbox_common.benchmark import (
    D1_LABEL,
    D1_USERNAME_PREFIX,
    D1Spec,
    d1_moment,
    d1_random,
    d1_user_id,
    d1_username,
    d1_uuid7,
)
from musicbox_core.apps.catalog.models import (
    BUCKETS,
    Album,
    AlbumArtist,
    AlbumRatingStats,
    Artist,
    DatePrecision,
    PrimaryType,
)
from musicbox_core.apps.catalog.search_text import album_search_text
from musicbox_core.apps.diary.models import DiaryEntry, Visibility
from musicbox_core.apps.feed.models import Activity, Verb
from musicbox_core.apps.interactions.models import Comment, CommentLike, PostLike, ReviewLike
from musicbox_core.apps.posts.models import Post
from musicbox_core.apps.ratings.models import Rating
from musicbox_core.apps.reviews.models import Review
from musicbox_core.apps.social.models import Follow
from musicbox_core.apps.users.models import UserProfile

BATCH = 5_000
PUBLIC_DIARY_SHARE = 0.8
POST_ALBUM_SHARE = 0.4
COMMENT_ON_POST_SHARE = 0.8
LIKE_SHARES = (("post", 2 / 3), ("review", 7 / 30))
COUNTER_BACKFILL = (
    """UPDATE post JOIN (SELECT post_id, COUNT(*) AS n FROM post_like GROUP BY post_id) AS c
    ON c.post_id = post.id SET post.like_count = c.n""",
    """UPDATE review JOIN (SELECT review_id, COUNT(*) AS n FROM review_like GROUP BY review_id) AS c
    ON c.review_id = review.id SET review.like_count = c.n""",
    """UPDATE comment JOIN (SELECT comment_id, COUNT(*) AS n FROM comment_like GROUP BY comment_id)
    AS c ON c.comment_id = comment.id SET comment.like_count = c.n""",
    """UPDATE post JOIN (SELECT post_id, COUNT(*) AS n FROM comment
    WHERE post_id IS NOT NULL GROUP BY post_id) AS c
    ON c.post_id = post.id SET post.comment_count = c.n""",
    """UPDATE review JOIN (SELECT review_id, COUNT(*) AS n FROM comment
    WHERE review_id IS NOT NULL GROUP BY review_id) AS c
    ON c.review_id = review.id SET review.comment_count = c.n""",
)
LOADED_MODELS: tuple[type[Model], ...] = (
    UserProfile,
    Artist,
    Album,
    AlbumArtist,
    AlbumRatingStats,
    Follow,
    Rating,
    Review,
    DiaryEntry,
    Post,
    Comment,
    PostLike,
    ReviewLike,
    CommentLike,
    Activity,
)
CONTENT_MODELS: tuple[type[Model], ...] = (Follow, Rating, Review, DiaryEntry, Post, Comment)


class BenchmarkTargetError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class Stamped:
    id: uuid.UUID
    owner: uuid.UUID
    at: dt.datetime


@dataclass(slots=True)
class D1Report:
    created: Counter[str] = field(default_factory=Counter)
    already_present: bool = False


def generate_d1(spec: D1Spec) -> D1Report:
    _ensure_benchmark_only()
    present = UserProfile.objects.filter(_d1_users()).count()
    if present == spec.users and Post.objects.filter(user__in=_d1_profiles()).exists():
        return D1Report(already_present=True)
    if present or Album.objects.filter(title__startswith="D-1 synthetic").exists():
        raise BenchmarkTargetError(
            "A partial D-1 dataset is present. Recreate the benchmark Compose project."
        )
    with transaction.atomic():
        report = _Generator(spec).run()
    _refresh_statistics()
    return report


def _refresh_statistics() -> None:
    tables = ", ".join(f"`{model._meta.db_table}`" for model in LOADED_MODELS)
    with connection.cursor() as database:
        database.execute(f"ANALYZE TABLE {tables}")
        database.fetchall()


def _d1_users() -> Q:
    return Q(username__startswith=D1_USERNAME_PREFIX)


def _d1_profiles() -> Any:
    return UserProfile.objects.filter(_d1_users())


def _ensure_benchmark_only() -> None:
    others = UserProfile.objects.exclude(_d1_users())
    if others.count() > 1:
        raise BenchmarkTargetError(
            "The database holds non-benchmark user profiles. "
            "D-1 runs only in a separate, empty Compose project."
        )
    for model in CONTENT_MODELS:
        owner = "follower" if model is Follow else "author" if model is Comment else "user"
        if model._default_manager.filter(**{f"{owner}__in": others}).exists():
            raise BenchmarkTargetError(
                f"Non-benchmark {model.__name__} rows exist; refusing to mix them with D-1."
            )


class _Generator:
    def __init__(self, spec: D1Spec) -> None:
        self.spec = spec
        self.report = D1Report()
        self.users = [d1_user_id(n) for n in range(1, spec.users + 1)]
        self.albums: list[uuid.UUID] = []
        self.ratings: dict[tuple[uuid.UUID, uuid.UUID], Stamped] = {}
        self.reviews: list[Stamped] = []
        self.posts: list[Stamped] = []
        self.comments: list[Stamped] = []
        self.activities: list[
            tuple[Verb, uuid.UUID, uuid.UUID | None, dt.datetime, str, uuid.UUID]
        ] = []
        self.activity_rng = d1_random("core.activities")

    def run(self) -> D1Report:
        self._profiles()
        self._catalog()
        self._follows()
        self._ratings_and_reviews()
        self._diary()
        self._posts()
        self._comments()
        self._likes()
        self._backfill_counters()
        self._save("activity", self._activity_rows())
        return self.report

    def _save(self, kind: str, rows: Iterable[Model]) -> None:
        iterator = iter(rows)
        while chunk := list(islice(iterator, BATCH)):
            type(chunk[0])._default_manager.bulk_create(chunk, batch_size=BATCH)
            self.report.created[kind] += len(chunk)

    def _profiles(self) -> None:
        rng = d1_random("core.profiles")
        self._save(
            "user_profile",
            (
                UserProfile(
                    user_id=user_id,
                    username=d1_username(number),
                    display_name=f"D-1 user {number:04d}",
                    bio="Synthetic benchmark account (D-1).",
                    profile_version=1,
                    joined_at=d1_moment(rng),
                )
                for number, user_id in enumerate(self.users, start=1)
            ),
        )

    def _catalog(self) -> None:
        rng = d1_random("core.catalog")
        artists = [
            Artist(
                id=uuid.uuid5(uuid.NAMESPACE_OID, f"d1-artist-{n}"),
                mbid=str(uuid.uuid5(uuid.NAMESPACE_OID, f"d1-artist-mbid-{n}")),
                name=f"D-1 synthetic artist {n:04d}",
                sort_name=f"D-1 synthetic artist {n:04d}",
                disambiguation=D1_LABEL,
            )
            for n in range(1, self.spec.artists + 1)
        ]
        self._save("artist", artists)
        albums, album_artists = [], []
        for n in range(1, self.spec.albums + 1):
            artist = artists[rng.randrange(len(artists))]
            title = f"D-1 synthetic album {n:05d}"
            album = Album(
                id=uuid.uuid5(uuid.NAMESPACE_OID, f"d1-album-{n}"),
                mbid=str(uuid.uuid5(uuid.NAMESPACE_OID, f"d1-album-mbid-{n}")),
                title=title,
                primary_type=PrimaryType.ALBUM if rng.random() < 0.85 else PrimaryType.EP,
                first_release_date=dt.date(rng.randrange(1960, 2026), 1, 1),
                date_precision=DatePrecision.YEAR,
                artist_credit=artist.name,
                search_text=album_search_text(title, artist.name),
            )
            albums.append(album)
            album_artists.append(AlbumArtist(album=album, position=0, artist=artist))
        self._save("album", albums)
        self._save("album_artist", album_artists)
        self.albums = [album.id for album in albums]

    def _follows(self) -> None:
        rng = d1_random("core.follows")
        power = self.spec.power_users
        regular = self.spec.users - power
        remaining = self.spec.follows - power * self.spec.power_follows
        base, extra = divmod(max(remaining, 0), max(regular, 1))
        rows = []
        for index, follower in enumerate(self.users):
            if index < power:
                count = self.spec.power_follows
            else:
                count = base + (1 if index - power < extra else 0)
            others = [user for user in self.users if user != follower]
            for followee in rng.sample(others, min(count, len(others))):
                rows.append(
                    Follow(follower_id=follower, followee_id=followee, created_at=d1_moment(rng))
                )
        self._save("follow", rows)

    def _ratings_and_reviews(self) -> None:
        rng = d1_random("core.ratings")
        per_user = self._spread(self.spec.ratings)
        ratings = []
        for user, count in zip(self.users, per_user, strict=True):
            for album in rng.sample(self.albums, min(count, len(self.albums))):
                at = d1_moment(rng)
                rating = Rating(
                    id=d1_uuid7(at, rng),
                    user_id=user,
                    album_id=album,
                    value=rng.randint(1, 10),
                    created_at=at,
                    updated_at=at,
                )
                ratings.append(rating)
                self.ratings[(user, album)] = Stamped(rating.id, user, at)
        self._save("rating", ratings)
        self._album_stats(ratings)
        self._reviews(rng)

    def _album_stats(self, ratings: list[Rating]) -> None:
        buckets: dict[uuid.UUID, Counter[int]] = {}
        for rating in ratings:
            buckets.setdefault(rating.album_id, Counter())[rating.value] += 1
        stats = []
        for album in self.albums:
            values = buckets.get(album, Counter())
            row = AlbumRatingStats(
                album_id=album,
                rating_count=values.total(),
                rating_sum=sum(value * count for value, count in values.items()),
            )
            for value, bucket in enumerate(BUCKETS, start=1):
                setattr(row, bucket, values[value])
            stats.append(row)
        self._save("album_rating_stats", stats)

    def _reviews(self, rng: random.Random) -> None:
        reviewed = set(rng.sample(sorted(self.ratings), min(self.spec.reviews, len(self.ratings))))
        rows: list[Review] = []
        for key, rating in sorted(self.ratings.items()):
            user, album = key
            if key in reviewed:
                at = d1_moment(rng, after=rating.at)
                review = Review(
                    id=d1_uuid7(at, rng),
                    user_id=user,
                    album_id=album,
                    body=f"{D1_LABEL}: review text {len(rows) + 1}.",
                    created_at=at,
                )
                rows.append(review)
                self.reviews.append(Stamped(review.id, user, at))
                self._activity(Verb.REVIEW, user, album, at, review_id=review.id)
            else:
                self._activity(Verb.RATING, user, album, rating.at, rating_id=rating.id)
        self._save("review", rows)

    def _diary(self) -> None:
        rng = d1_random("core.diary")
        rows = []
        for user, count in zip(self.users, self._spread(self.spec.diary_entries), strict=True):
            for _ in range(count):
                at = d1_moment(rng)
                album = self.albums[rng.randrange(len(self.albums))]
                public = rng.random() < PUBLIC_DIARY_SHARE
                entry = DiaryEntry(
                    id=d1_uuid7(at, rng),
                    user_id=user,
                    album_id=album,
                    listened_on=at.date(),
                    note=f"{D1_LABEL}: listen.",
                    visibility=Visibility.PUBLIC if public else Visibility.PRIVATE,
                    created_at=at,
                    updated_at=at,
                )
                rows.append(entry)
                if public:
                    self._activity(Verb.DIARY, user, album, at, diary_entry_id=entry.id)
        self._save("diary_entry", rows)

    def _posts(self) -> None:
        rng = d1_random("core.posts")
        rows: list[Post] = []
        for user, count in zip(self.users, self._spread(self.spec.posts), strict=True):
            for _ in range(count):
                at = d1_moment(rng)
                album = (
                    self.albums[rng.randrange(len(self.albums))]
                    if rng.random() < POST_ALBUM_SHARE
                    else None
                )
                post = Post(
                    id=d1_uuid7(at, rng),
                    user_id=user,
                    album_id=album,
                    body=f"{D1_LABEL}: post {len(rows) + 1}.",
                    created_at=at,
                )
                rows.append(post)
                self.posts.append(Stamped(post.id, user, at))
                self._activity(Verb.POST, user, album, at, post_id=post.id)
        self._save("post", rows)

    def _comments(self) -> None:
        rng = d1_random("core.comments")
        rows = []
        for number in range(1, self.spec.comments + 1):
            on_post = not self.reviews or rng.random() < COMMENT_ON_POST_SHARE
            target = rng.choice(self.posts if on_post else self.reviews)
            at = d1_moment(rng, after=target.at)
            comment = Comment(
                id=d1_uuid7(at, rng),
                author_id=self.users[rng.randrange(len(self.users))],
                body=f"{D1_LABEL}: comment {number}.",
                created_at=at,
                **{"post_id" if on_post else "review_id": target.id},
            )
            rows.append(comment)
            self.comments.append(Stamped(comment.id, comment.author_id, at))
        self._save("comment", rows)

    def _likes(self) -> None:
        rng = d1_random("core.likes")
        planned = self._like_plan()
        for kind, model, targets, count in planned:
            edges: dict[tuple[uuid.UUID, uuid.UUID], Stamped] = {}
            limit = len(targets) * len(self.users)
            while len(edges) < min(count, limit):
                target = rng.choice(targets)
                user = self.users[rng.randrange(len(self.users))]
                edges.setdefault((user, target.id), target)
            rows = []
            for (user, target_id), target in sorted(edges.items()):
                rows.append(
                    model(
                        user_id=user,
                        created_at=d1_moment(rng, after=target.at),
                        **{f"{kind}_id": target_id},
                    )
                )
            self._save(f"{kind}_like", rows)

    def _like_plan(self) -> list[tuple[str, type[Model], list[Stamped], int]]:
        total = self.spec.likes
        posts = round(total * LIKE_SHARES[0][1])
        reviews = round(total * LIKE_SHARES[1][1]) if self.reviews else 0
        return [
            ("post", PostLike, self.posts, posts),
            ("review", ReviewLike, self.reviews, reviews),
            ("comment", CommentLike, self.comments, total - posts - reviews),
        ]

    def _backfill_counters(self) -> None:
        with connection.cursor() as database:
            for statement in COUNTER_BACKFILL:
                database.execute(statement)

    def _activity(
        self, verb: Verb, actor: uuid.UUID, album: uuid.UUID | None, at: dt.datetime, **source: Any
    ) -> None:
        (column, source_id), *_ = source.items()
        self.activities.append((verb, actor, album, at, column, source_id))

    def _activity_rows(self) -> Iterator[Activity]:
        for verb, actor, album, at, column, source_id in self.activities:
            yield Activity(
                id=d1_uuid7(at, self.activity_rng),
                actor_id=actor,
                verb=verb,
                album_id=album,
                created_at=at,
                **{column: source_id},
            )

    def _spread(self, total: int) -> list[int]:
        base, extra = divmod(total, len(self.users))
        return [base + (1 if index < extra else 0) for index in range(len(self.users))]
