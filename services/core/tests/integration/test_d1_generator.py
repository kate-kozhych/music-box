from __future__ import annotations

from typing import Any

import pytest
from django.core.management import CommandError, call_command
from django.db import connection, models, transaction
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient
from tests.conftest import ProfileFactory, TokenFactory, auth

from musicbox_common.benchmark import D1Spec, d1_user_id
from musicbox_core.apps.catalog.models import Album, AlbumRatingStats, PrimaryType
from musicbox_core.apps.demo.benchmark import BenchmarkTargetError, generate_d1
from musicbox_core.apps.diary.models import DiaryEntry, Visibility
from musicbox_core.apps.feed.models import Activity, Verb
from musicbox_core.apps.interactions.counters import rebuild_all
from musicbox_core.apps.interactions.models import Comment, CommentLike, PostLike, ReviewLike
from musicbox_core.apps.platform.models import OutboxEvent
from musicbox_core.apps.posts.models import Post
from musicbox_core.apps.ratings.models import Rating
from musicbox_core.apps.ratings.services import rebuild_stats
from musicbox_core.apps.reviews.models import Review
from musicbox_core.apps.social.models import Follow
from musicbox_core.apps.users.models import UserProfile

pytestmark = [pytest.mark.django_db(transaction=True), pytest.mark.integration]

SPEC = D1Spec().scaled(0.01)
REAL_MBID = "45536412-c62c-34fc-9524-0bac1d2542c1"


class RollbackError(Exception):
    pass


def fingerprint() -> dict[str, Any]:
    return {
        "posts": sorted(Post.objects.values_list("id", "user_id", "body", "created_at")),
        "follows": sorted(Follow.objects.values_list("follower_id", "followee_id")),
        "ratings": sorted(Rating.objects.values_list("id", "value")),
        "likes": PostLike.objects.count() + ReviewLike.objects.count(),
    }


def counters() -> list[tuple[Any, ...]]:
    return sorted(
        [
            *Post.objects.values_list("id", "like_count", "comment_count"),
            *Review.objects.values_list("id", "like_count", "comment_count"),
            *Comment.objects.values_list("id", "like_count"),
        ]
    )


def stats() -> list[tuple[Any, ...]]:
    return sorted(AlbumRatingStats.objects.values_list())


def test_d1_writes_the_scaled_dataset_without_events() -> None:
    report = generate_d1(SPEC)

    likes = PostLike.objects.count() + ReviewLike.objects.count() + CommentLike.objects.count()
    assert UserProfile.objects.count() == SPEC.users
    assert Album.objects.filter(title__startswith="D-1 synthetic").count() == SPEC.albums
    assert Follow.objects.count() == SPEC.follows
    assert Rating.objects.count() == SPEC.ratings
    assert Review.objects.count() == SPEC.reviews
    assert DiaryEntry.objects.count() == SPEC.diary_entries
    assert Post.objects.count() == SPEC.posts
    assert Comment.objects.count() == SPEC.comments
    assert likes == SPEC.likes
    assert report.created["user_profile"] == SPEC.users
    assert OutboxEvent.objects.count() == 0


def test_d1_power_users_follow_their_configured_number_of_accounts() -> None:
    generate_d1(SPEC)

    assert Follow.objects.filter(follower_id=d1_user_id(1)).count() == SPEC.power_follows
    assert not Follow.objects.filter(follower_id=models.F("followee_id")).exists()


def test_d1_backfilled_aggregates_match_a_rebuild() -> None:
    generate_d1(SPEC)
    before_counters, before_stats = counters(), stats()

    rebuild_all()
    rebuild_stats(Album.objects.values_list("id", flat=True))

    assert counters() == before_counters
    assert stats() == before_stats
    assert Post.objects.filter(like_count__gt=0).exists()


def test_d1_backfilled_activities_follow_the_feed_rules() -> None:
    generate_d1(SPEC)

    public = DiaryEntry.objects.filter(visibility=Visibility.PUBLIC).count()
    assert Activity.objects.filter(verb=Verb.POST).count() == SPEC.posts
    assert Activity.objects.filter(verb=Verb.REVIEW).count() == SPEC.reviews
    assert Activity.objects.filter(verb=Verb.RATING).count() == SPEC.ratings - SPEC.reviews
    assert Activity.objects.filter(verb=Verb.DIARY).count() == public
    assert 0 < public < SPEC.diary_entries


def test_d1_home_feed_reads_the_backfilled_activities(make_token: TokenFactory) -> None:
    generate_d1(SPEC)
    reader = UserProfile.objects.get(user_id=d1_user_id(1))

    response = auth(APIClient(), make_token(reader)).get("/api/v1/feed")

    assert response.status_code == 200
    assert len(response.json()["items"]) == 20


def test_d1_is_deterministic() -> None:
    def run() -> dict[str, Any]:
        try:
            with transaction.atomic():
                generate_d1(SPEC)
                raise RollbackError(fingerprint())
        except RollbackError as done:
            return dict(done.args[0])

    assert run() == run()


def test_d1_refreshes_index_statistics_after_the_bulk_load() -> None:
    with CaptureQueriesContext(connection) as queries:
        generate_d1(SPEC)

    analyze = [q["sql"] for q in queries.captured_queries if q["sql"].startswith("ANALYZE TABLE")]
    assert len(analyze) == 1
    assert "`activity`" in analyze[0]
    assert "`follow`" in analyze[0]


def test_d1_is_written_once() -> None:
    generate_d1(SPEC)

    assert generate_d1(SPEC).already_present
    assert UserProfile.objects.count() == SPEC.users


def test_d1_keeps_the_real_catalog_fixtures_apart() -> None:
    real = Album.objects.create(
        mbid=REAL_MBID, title="Baduizm", primary_type=PrimaryType.ALBUM, artist_credit="Erykah Badu"
    )
    row = Album.objects.filter(id=real.id).values().get()

    generate_d1(SPEC)

    assert Album.objects.filter(id=real.id).values().get() == row
    assert not Album.objects.filter(mbid=REAL_MBID).exclude(id=real.id).exists()
    assert Album.objects.exclude(id=real.id).exclude(title__startswith="D-1 synthetic").count() == 0


def test_d1_refuses_a_database_with_real_content(make_user: ProfileFactory) -> None:
    author = make_user("kate")
    Post.objects.create(user=author, body="Real post", created_at=author.joined_at)

    with pytest.raises(BenchmarkTargetError, match="Post"):
        generate_d1(SPEC)

    assert UserProfile.objects.count() == 1


def test_d1_refuses_a_database_with_several_real_users(make_user: ProfileFactory) -> None:
    make_user("demo_mira")
    make_user("demo_noor")

    with pytest.raises(BenchmarkTargetError, match="separate, empty"):
        generate_d1(SPEC)


def test_d1_refuses_a_partial_dataset() -> None:
    Album.objects.create(
        mbid="00000000-0000-4000-8000-000000000001",
        title="D-1 synthetic album 00001",
        primary_type=PrimaryType.ALBUM,
        artist_credit="D-1 synthetic artist 0001",
    )

    with pytest.raises(BenchmarkTargetError, match="partial"):
        generate_d1(SPEC)


def test_d1_command_requires_the_benchmark_flag() -> None:
    with pytest.raises(CommandError):
        call_command("generate_d1", "--scale", "0.01")
