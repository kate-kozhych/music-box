from __future__ import annotations

import datetime as dt

from musicbox_common.benchmark import (
    D1_END,
    D1Spec,
    d1_email,
    d1_moment,
    d1_random,
    d1_user_id,
    d1_username,
    d1_uuid7,
    is_d1_username,
)


def test_d1_full_spec_matches_requirements_section_8_1() -> None:
    spec = D1Spec()

    assert (spec.users, spec.follows, spec.albums, spec.artists) == (1000, 50_000, 10_000, 2_000)
    assert (spec.ratings, spec.reviews, spec.diary_entries, spec.posts) == (
        100_000,
        30_000,
        50_000,
        50_000,
    )
    assert (spec.comments, spec.likes, spec.power_users, spec.power_follows) == (
        150_000,
        300_000,
        10,
        500,
    )


def test_d1_identities_are_the_same_in_every_service() -> None:
    assert d1_user_id(7) == d1_user_id(7)
    assert d1_user_id(7) != d1_user_id(8)
    assert d1_username(7) == "d1_user_0007"
    assert d1_email(7) == "d1_user_0007@d1.musicbox.example.com"
    assert is_d1_username("d1_user_0007")
    assert not is_d1_username("demo_mira")


def test_d1_random_streams_are_reproducible() -> None:
    first = [d1_random("posts").random() for _ in range(3)]

    assert first == [d1_random("posts").random() for _ in range(3)]
    assert d1_random("posts").random() != d1_random("likes").random()


def test_d1_moments_stay_inside_the_365_day_window_and_after_their_target() -> None:
    rng = d1_random("moments")
    target = D1_END - dt.timedelta(days=3)

    moments = [d1_moment(rng) for _ in range(200)]
    later = [d1_moment(rng, after=target) for _ in range(200)]

    assert all(D1_END - dt.timedelta(days=365) <= m < D1_END for m in moments)
    assert all(target <= m < D1_END for m in later)


def test_d1_uuid7_is_time_ordered_and_deterministic() -> None:
    early = D1_END - dt.timedelta(days=2)
    late = D1_END - dt.timedelta(days=1)

    first = d1_uuid7(early, d1_random("ids"))

    assert first == d1_uuid7(early, d1_random("ids"))
    assert first.version == 7
    assert first < d1_uuid7(late, d1_random("ids"))


def test_d1_scaled_spec_keeps_the_shape_and_small_minimums() -> None:
    small = D1Spec().scaled(0.01)

    assert small.users == 20
    assert small.power_follows < small.users
    assert small.follows == 190
    assert small.likes == 3_000
    assert D1Spec().scaled(1) == D1Spec()
