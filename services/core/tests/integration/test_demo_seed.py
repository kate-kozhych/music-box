from __future__ import annotations

from collections.abc import Callable
from io import StringIO
from typing import Any

import pytest
from django.core.management import CommandError, call_command
from django.db.models import Model
from tests.conftest import ProfileFactory

from musicbox_common.auth import Principal, Role
from musicbox_core.apps.catalog.models import Album, AlbumRatingStats, PrimaryType
from musicbox_core.apps.demo import content
from musicbox_core.apps.demo.seeding import DemoSeedError, seed_demo_content, wait_for_profiles
from musicbox_core.apps.diary.models import DiaryEntry, Visibility
from musicbox_core.apps.feed.models import Activity
from musicbox_core.apps.interactions.models import Comment, CommentLike, PostLike, ReviewLike
from musicbox_core.apps.platform.models import OutboxEvent
from musicbox_core.apps.posts.models import Post
from musicbox_core.apps.posts.services import create_post
from musicbox_core.apps.ratings.models import Rating
from musicbox_core.apps.ratings.services import set_rating
from musicbox_core.apps.reviews.models import Review
from musicbox_core.apps.social.models import Follow
from musicbox_core.apps.users.models import UserProfile, UserStatus

pytestmark = [pytest.mark.django_db, pytest.mark.integration]

TABLES: tuple[type[Model], ...] = (
    UserProfile,
    Follow,
    Rating,
    AlbumRatingStats,
    Review,
    DiaryEntry,
    Post,
    Comment,
    PostLike,
    ReviewLike,
    CommentLike,
    Activity,
    OutboxEvent,
)


@pytest.fixture
def demo_albums(db: None) -> dict[str, Album]:
    albums = {}
    for number, (key, mbid) in enumerate(content.ALBUMS.items(), start=1):
        album = Album.objects.create(
            mbid=mbid,
            title=f"Demo album {number}",
            primary_type=PrimaryType.ALBUM,
            artist_credit="Artist",
        )
        AlbumRatingStats.objects.create(album=album)
        albums[key] = album
    return albums


@pytest.fixture
def demo_users(make_user: ProfileFactory) -> dict[str, UserProfile]:
    return {name: make_user(name) for name in content.USERS}


def snapshot() -> dict[str, list[tuple[Any, ...]]]:
    return {
        model.__name__: sorted(
            tuple(str(v) for v in row) for row in model._default_manager.values_list()
        )
        for model in TABLES
    }


def principal(profile: UserProfile) -> Principal:
    return Principal(profile.user_id, profile.username, Role.USER, "test", 0.0, 2**31)


def event_count(event_type: str) -> int:
    return OutboxEvent.objects.filter(type=event_type).count()


@pytest.mark.usefixtures("demo_albums", "demo_users")
def test_us045_seed_creates_follows_content_and_interactions() -> None:
    report = seed_demo_content(timeout=0)

    assert report.skipped == []
    assert Follow.objects.count() == len(content.FOLLOWS)
    assert Review.objects.count() == len(content.REVIEWS)
    assert DiaryEntry.objects.count() == len(content.LISTENS)
    assert DiaryEntry.objects.filter(visibility=Visibility.PRIVATE).count() == 4
    assert Post.objects.count() == len(content.POSTS)
    assert Post.objects.exclude(album=None).count() == sum(1 for p in content.POSTS if p.album)
    assert Comment.objects.count() == len(content.COMMENTS)
    assert PostLike.objects.count() + ReviewLike.objects.count() + CommentLike.objects.count() == (
        len(content.LIKES)
    )
    assert Rating.objects.count() >= len(content.RATINGS)
    assert event_count("core.follow.created.v1") == len(content.FOLLOWS)
    assert event_count("core.comment.created.v1") == len(content.COMMENTS)
    assert event_count("core.like.created.v1") == len(content.LIKES)
    assert Activity.objects.filter(verb="POST").count() == len(content.POSTS)


@pytest.mark.usefixtures("demo_users")
def test_us045_demo_ratings_are_stored_in_half_star_steps(demo_albums: dict[str, Album]) -> None:
    seed_demo_content(timeout=0)

    mira = UserProfile.objects.get(username="demo_mira")
    assert Rating.objects.get(user=mira, album=demo_albums["baduizm"]).value == 10
    assert Rating.objects.get(user=mira, album=demo_albums["homework"]).value == 6


@pytest.mark.usefixtures("demo_albums", "demo_users")
def test_us045_relistens_are_separate_diary_entries() -> None:
    seed_demo_content(timeout=0)

    mira = UserProfile.objects.get(username="demo_mira")
    assert DiaryEntry.objects.filter(user=mira, album__mbid=content.ALBUMS["baduizm"]).count() == 2


def test_us045_seeding_twice_changes_nothing_and_leaves_other_users_alone(
    demo_albums: dict[str, Album],
    demo_users: dict[str, UserProfile],
    make_user: ProfileFactory,
) -> None:
    own = make_user("own_user")
    set_rating(principal(own), str(demo_albums["baduizm"].id), 2)
    create_post(principal(own), "My own post", None)
    seed_demo_content(timeout=0)
    first = snapshot()

    report = seed_demo_content(timeout=0)

    assert sum(report.created.values()) == 0
    assert snapshot() == first
    assert Rating.objects.get(user=own).value == 2
    assert Post.objects.filter(user=own).count() == 1


@pytest.mark.usefixtures("demo_albums")
def test_us045_a_deleted_demo_record_is_added_back_without_touching_the_rest(
    demo_users: dict[str, UserProfile],
) -> None:
    seed_demo_content(timeout=0)
    Post.objects.filter(user=demo_users["demo_liam"]).delete()
    kept = sorted(Post.objects.values_list("id", flat=True))

    report = seed_demo_content(timeout=0)

    assert report.created == {"post": 1}
    assert set(kept) <= set(Post.objects.values_list("id", flat=True))


@pytest.mark.usefixtures("demo_albums")
def test_us045_inactive_demo_accounts_get_no_new_content(
    make_user: ProfileFactory,
) -> None:
    for name in content.USERS:
        status = UserStatus.BLOCKED if name == "demo_liam" else UserStatus.ACTIVE
        make_user(name, status=status)

    report = seed_demo_content(timeout=0)

    liam = UserProfile.objects.get(username="demo_liam")
    assert not Post.objects.filter(user=liam).exists()
    assert not Follow.objects.filter(followee=liam).exists()
    assert report.skipped == []


@pytest.mark.usefixtures("demo_albums")
def test_us045_seed_fails_clearly_without_demo_profiles(make_user: ProfileFactory) -> None:
    make_user("demo_mira")

    with pytest.raises(DemoSeedError, match="demo_tomasz"):
        seed_demo_content(timeout=0)

    assert Follow.objects.count() == 0


@pytest.mark.usefixtures("demo_users")
def test_us045_seed_fails_clearly_without_catalog_fixtures() -> None:
    with pytest.raises(DemoSeedError, match="seed-catalog"):
        seed_demo_content(timeout=0)


def test_waiting_for_profiles_polls_until_they_arrive(make_user: ProfileFactory) -> None:
    sleeps: list[float] = []

    def arrive(seconds: float) -> None:
        sleeps.append(seconds)
        make_user("late_user")

    found = wait_for_profiles(["late_user"], timeout=30, poll=0.5, sleep=arrive)

    assert set(found) == {"late_user"}
    assert sleeps == [0.5]


@pytest.mark.usefixtures("demo_albums", "demo_users")
def test_command_reports_what_it_created(capsys: pytest.CaptureFixture[str]) -> None:
    out = StringIO()
    call_command("seed_demo_content", "--wait", "0", stdout=out)
    call_command("seed_demo_content", "--wait", "0", stdout=out)

    lines = out.getvalue().splitlines()
    assert lines[0].startswith("Demo content ready. Created: comment=11")
    assert lines[1] == "Demo content ready. Created: nothing."


def test_command_turns_missing_profiles_into_a_command_error(db: None) -> None:
    run: Callable[..., None] = call_command
    with pytest.raises(CommandError, match="seed-demo"):
        run("seed_demo_content", "--wait", "0")
