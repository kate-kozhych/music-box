from __future__ import annotations

import datetime as dt
import random
import uuid
from dataclasses import dataclass, replace

D1_NAMESPACE = uuid.UUID("5d1b7e1a-4c3f-5b0e-9d1a-0d1b3e7c2026")
D1_SEED = 20261202
D1_USERNAME_PREFIX = "d1_user_"
D1_EMAIL_DOMAIN = "d1.musicbox.example.com"
D1_LABEL = "D-1 synthetic benchmark data"
D1_END = dt.datetime(2026, 11, 30, tzinfo=dt.UTC)
D1_SPAN = dt.timedelta(days=365)

_RAND_B_MASK = (1 << 62) - 1


@dataclass(frozen=True, slots=True)
class D1Spec:
    users: int = 1_000
    power_users: int = 10
    power_follows: int = 500
    follows: int = 50_000
    albums: int = 10_000
    artists: int = 2_000
    ratings: int = 100_000
    reviews: int = 30_000
    diary_entries: int = 50_000
    posts: int = 50_000
    comments: int = 150_000
    likes: int = 300_000

    def scaled(self, factor: float) -> D1Spec:
        if factor == 1:
            return self

        def part(value: int, minimum: int = 1) -> int:
            return max(minimum, round(value * factor))

        users = part(self.users, 20)
        return replace(
            self,
            users=users,
            power_users=part(self.power_users),
            power_follows=min(users - 1, part(self.power_follows, 5)),
            follows=min(part(self.follows, 40), users * (users - 1) // 2),
            albums=part(self.albums, 20),
            artists=part(self.artists, 5),
            ratings=part(self.ratings, 40),
            reviews=part(self.reviews, 10),
            diary_entries=part(self.diary_entries, 10),
            posts=part(self.posts, 10),
            comments=part(self.comments, 20),
            likes=part(self.likes, 40),
        )


def d1_user_id(number: int) -> uuid.UUID:
    return uuid.uuid5(D1_NAMESPACE, f"user-{number}")


def d1_username(number: int) -> str:
    return f"{D1_USERNAME_PREFIX}{number:04d}"


def d1_email(number: int) -> str:
    return f"{d1_username(number)}@{D1_EMAIL_DOMAIN}"


def is_d1_username(username: str) -> bool:
    return username.startswith(D1_USERNAME_PREFIX)


def d1_random(stream: str) -> random.Random:
    return random.Random(f"{D1_SEED}:{stream}")  # noqa: S311


def d1_moment(rng: random.Random, after: dt.datetime | None = None) -> dt.datetime:
    start = max(after, D1_END - D1_SPAN) if after else D1_END - D1_SPAN
    seconds = int((D1_END - start).total_seconds())
    return start + dt.timedelta(seconds=rng.randrange(max(seconds, 1)))


def d1_uuid7(moment: dt.datetime, rng: random.Random) -> uuid.UUID:
    unix_ms = int(moment.timestamp() * 1000)
    rand = rng.getrandbits(74)
    rand_a = (rand >> 62) & 0xFFF
    rand_b = rand & _RAND_B_MASK
    value = (unix_ms & 0xFFFF_FFFF_FFFF) << 80 | 0x7 << 76 | rand_a << 64 | 0b10 << 62 | rand_b
    return uuid.UUID(int=value)


__all__ = [
    "D1_EMAIL_DOMAIN",
    "D1_END",
    "D1_LABEL",
    "D1_SEED",
    "D1_USERNAME_PREFIX",
    "D1Spec",
    "d1_email",
    "d1_moment",
    "d1_random",
    "d1_user_id",
    "d1_username",
    "d1_uuid7",
    "is_d1_username",
]
