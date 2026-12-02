from __future__ import annotations

import time
from collections import Counter
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field

from django.db.models import Model

from musicbox_common.auth import Principal, Role
from musicbox_common.errors import AppError
from musicbox_core.apps.catalog.models import Album
from musicbox_core.apps.demo import content
from musicbox_core.apps.diary.models import DiaryEntry, Visibility
from musicbox_core.apps.diary.services import log_listen
from musicbox_core.apps.interactions.likes import like
from musicbox_core.apps.interactions.models import Comment
from musicbox_core.apps.interactions.services import create_comment
from musicbox_core.apps.platform.content import ContentType
from musicbox_core.apps.posts.models import Post
from musicbox_core.apps.posts.services import create_post
from musicbox_core.apps.ratings.models import Rating
from musicbox_core.apps.ratings.services import set_rating
from musicbox_core.apps.reviews.models import Review
from musicbox_core.apps.reviews.services import create_review
from musicbox_core.apps.social.services import follow
from musicbox_core.apps.users.models import UserProfile

TOKEN_LIFETIME_SECONDS = 600


def half_stars(stars: int) -> int:
    return stars * 2


class DemoSeedError(Exception):
    pass


@dataclass(slots=True)
class DemoSeedReport:
    created: Counter[str] = field(default_factory=Counter)
    skipped: list[str] = field(default_factory=list)


@dataclass(slots=True)
class DemoWorld:
    profiles: dict[str, UserProfile]
    albums: dict[str, Album]
    report: DemoSeedReport = field(default_factory=DemoSeedReport)

    def principal(self, username: str) -> Principal:
        profile = self.profiles[username]
        now = time.time()
        return Principal(
            user_id=profile.user_id,
            username=profile.username,
            role=Role.USER,
            jti=f"demo-seed-{profile.user_id}",
            issued_at=now,
            expires_at=int(now) + TOKEN_LIFETIME_SECONDS,
        )

    def is_active(self, username: str) -> bool:
        return self.profiles[username].is_active

    def album_id(self, key: str) -> str:
        return str(self.albums[key].id)


def wait_for_profiles(
    usernames: Iterable[str],
    timeout: float,
    poll: float = 1.0,
    sleep: Callable[[float], None] = time.sleep,
) -> dict[str, UserProfile]:
    wanted = set(usernames)
    deadline = time.monotonic() + timeout
    while True:
        found = {p.username: p for p in UserProfile.objects.filter(username__in=wanted)}
        if set(found) == wanted:
            return found
        if time.monotonic() >= deadline:
            missing = ", ".join(sorted(wanted - set(found)))
            raise DemoSeedError(
                f"Demo accounts have no Core profile yet: {missing}. "
                "Run the Identity seed-demo job first and keep core-consumer running."
            )
        sleep(poll)


def load_albums() -> dict[str, Album]:
    by_mbid = {a.mbid: a for a in Album.objects.filter(mbid__in=content.ALBUMS.values())}
    missing = sorted(key for key, mbid in content.ALBUMS.items() if mbid not in by_mbid)
    if missing:
        raise DemoSeedError(
            f"Catalog fixtures are missing demo albums: {', '.join(missing)}. "
            "Run the seed-catalog job first."
        )
    return {key: by_mbid[mbid] for key, mbid in content.ALBUMS.items()}


def seed_demo_content(timeout: float = 60.0) -> DemoSeedReport:
    world = DemoWorld(profiles=wait_for_profiles(content.USERS, timeout), albums=load_albums())
    for step in (
        _follows,
        _ratings,
        _reviews,
        _listens,
        _posts,
        _comments,
        _likes,
    ):
        step(world)
    return world.report


def _attempt(
    world: DemoWorld, kind: str, label: str, action: Callable[..., object], *args: object
) -> None:
    try:
        created = action(*args)
    except AppError as error:
        world.report.skipped.append(f"{kind} {label}: {error.code.value}")
        return
    if created is not False:
        world.report.created[kind] += 1


def _active(world: DemoWorld, *usernames: str) -> bool:
    return all(world.is_active(name) for name in usernames)


def _follows(world: DemoWorld) -> None:
    for follower, followee in content.FOLLOWS:
        if _active(world, follower, followee):
            _attempt(
                world,
                "follow",
                f"{follower}->{followee}",
                follow,
                world.principal(follower),
                followee,
            )


def _ratings(world: DemoWorld) -> None:
    for user, album, value in content.RATINGS:
        if not _active(world, user) or _exists(
            Rating, user=world.profiles[user], album=world.albums[album]
        ):
            continue
        _attempt(
            world,
            "rating",
            f"{user}/{album}",
            set_rating,
            world.principal(user),
            world.album_id(album),
            half_stars(value),
        )


def _reviews(world: DemoWorld) -> None:
    for review in content.REVIEWS:
        if not _active(world, review.author) or _exists(
            Review, user=world.profiles[review.author], album=world.albums[review.album]
        ):
            continue
        _attempt(
            world,
            "review",
            f"{review.author}/{review.album}",
            create_review,
            world.principal(review.author),
            world.album_id(review.album),
            review.body,
            half_stars(review.rating),
        )


def _listens(world: DemoWorld) -> None:
    for listen in content.LISTENS:
        if not _active(world, listen.user) or _exists(
            DiaryEntry,
            user=world.profiles[listen.user],
            album=world.albums[listen.album],
            listened_on=listen.listened_on,
        ):
            continue
        fields = {
            "album_id": world.album_id(listen.album),
            "listened_on": listen.listened_on,
            "rating": None if listen.rating is None else half_stars(listen.rating),
            "note": listen.note,
            "visibility": Visibility.PRIVATE if listen.private else Visibility.PUBLIC,
        }
        _attempt(
            world,
            "diary_entry",
            f"{listen.user}/{listen.album}/{listen.listened_on}",
            log_listen,
            world.principal(listen.user),
            fields,
        )


def _posts(world: DemoWorld) -> None:
    for post in content.POSTS:
        if not _active(world, post.author) or _exists(
            Post, user=world.profiles[post.author], body=post.body
        ):
            continue
        album = world.albums[post.album].id if post.album else None
        _attempt(
            world,
            "post",
            post.key,
            create_post,
            world.principal(post.author),
            post.body,
            album,
        )


def _comments(world: DemoWorld) -> None:
    for comment in content.COMMENTS:
        target_type, target = _target(world, comment.target)
        if target is None or not _active(world, comment.author):
            continue
        if _exists(
            Comment,
            author=world.profiles[comment.author],
            body=comment.body,
            **{target_type.value: target},
        ):
            continue
        _attempt(
            world,
            "comment",
            f"{comment.author}@{comment.target[1]}",
            create_comment,
            world.principal(comment.author),
            target_type,
            str(target.pk),
            comment.body,
        )


def _likes(world: DemoWorld) -> None:
    for user, reference in content.LIKES:
        target_type, target = _target(world, reference)
        if target is None or not _active(world, user):
            continue
        _attempt(
            world,
            "like",
            f"{user}@{reference[1]}",
            like,
            world.principal(user),
            target_type,
            str(target.pk),
        )


def _target(world: DemoWorld, reference: tuple[str, str]) -> tuple[ContentType, Model | None]:
    kind, key = reference
    if kind == "post":
        post = next(p for p in content.POSTS if p.key == key)
        return ContentType.POST, _first(Post, user=world.profiles[post.author], body=post.body)
    if kind == "review":
        author, album = key.split(":")
        return ContentType.REVIEW, _first(
            Review, user=world.profiles[author], album=world.albums[album]
        )
    author, post_key = key.split(":")
    _, post_row = _target(world, ("post", post_key))
    if post_row is None:
        return ContentType.COMMENT, None
    return ContentType.COMMENT, _first(Comment, author=world.profiles[author], post=post_row)


def _exists(model: type[Model], **lookup: object) -> bool:
    return bool(model._default_manager.filter(**lookup).exists())


def _first(model: type[Model], **lookup: object) -> Model | None:
    return model._default_manager.filter(**lookup).order_by("pk").first()
