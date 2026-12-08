from __future__ import annotations

import datetime as dt
from typing import Any

import pytest
from rest_framework.test import APIClient
from tests.api.conftest import AlbumFactory, ClientFactory
from tests.api.test_ratings import status_event
from tests.conftest import ProfileFactory

from musicbox_core.apps.catalog.models import Album, AlbumRatingStats, DatePrecision
from musicbox_core.apps.users.models import UserProfile

pytestmark = pytest.mark.django_db

URL = "/api/v1/discover/albums"


def rated(album: Album, count: int, total: int) -> Album:
    AlbumRatingStats.objects.filter(album=album).update(rating_count=count, rating_sum=total)
    return album


def released(album: Album, year: int) -> Album:
    Album.objects.filter(pk=album.pk).update(
        first_release_date=dt.date(year, 1, 1), date_precision=DatePrecision.YEAR
    )
    return album


def ids(body: Any) -> list[str]:
    return [item["id"] for item in body["items"]]


def test_most_rated_albums_come_first_then_the_higher_average_then_the_id(
    api: APIClient, make_album: AlbumFactory
) -> None:
    albums = [make_album(number) for number in range(5)]
    for album, (count, total) in zip(
        albums, [(1, 10), (3, 12), (3, 24), (2, 8), (2, 8)], strict=True
    ):
        rated(album, count, total)

    body = api.get(URL).json()

    tied = sorted(albums[3:], key=lambda album: album.id.bytes, reverse=True)
    assert ids(body) == [str(album.id) for album in (albums[2], albums[1], *tied, albums[0])]
    assert (body["items"][0]["rating_count"], body["items"][0]["average"]) == (3, 4.0)


def test_cold_start_lists_unrated_albums_by_newest_release(
    api: APIClient, make_album: AlbumFactory
) -> None:
    undated = make_album(1)
    old, new = released(make_album(2), 1970), released(make_album(3), 2024)
    same_year = released(make_album(4), 2024)
    AlbumRatingStats.objects.filter(album=old).delete()

    body = api.get(URL, {"sort": "popular"}).json()

    tied = sorted((new, same_year), key=lambda album: album.id.bytes, reverse=True)
    assert ids(body) == [str(album.id) for album in (*tied, old, undated)]
    assert all((item["rating_count"], item["average"]) == (0, None) for item in body["items"])


def test_an_empty_catalog_is_an_empty_page(api: APIClient) -> None:
    body = api.get(URL).json()

    assert (body["items"], body["total"], body["page"], body["size"]) == ([], 0, 1, 20)


@pytest.mark.parametrize("size", [1, 2, 3, 5])
def test_paging_crosses_from_rated_to_unrated_albums_without_gaps(
    api: APIClient, make_album: AlbumFactory, size: int
) -> None:
    for number in range(8):
        album = make_album(number)
        if number % 2 or number == 0:
            rated(album, 1 + number // 3, 5)
    whole = ids(api.get(URL, {"size": 50}).json())

    pages = [api.get(URL, {"size": size, "page": page}).json() for page in range(1, 10)]

    assert [album for page in pages for album in ids(page)] == whole
    assert len(set(whole)) == 8
    assert {page["total"] for page in pages} == {8}


@pytest.mark.parametrize(
    "params",
    [
        {"sort": "rating"},
        {"sort": "TOP_RATED"},
        {"sort": ""},
        {"page": 0},
        {"page": "x"},
        {"size": 51},
        {"size": 0},
    ],
)
def test_bad_parameters_are_422(api: APIClient, params: Any) -> None:
    assert api.get(URL, params).status_code == 422


def test_guests_and_users_see_the_same_page_and_nobody_can_write(
    client_for: ClientFactory, ann: UserProfile, root: UserProfile, make_album: AlbumFactory
) -> None:
    make_album()
    pages = [
        client.get(URL).json()
        for client in (client_for(), client_for(ann), client_for(root, role="ADMIN"))
    ]

    assert pages[0] == pages[1] == pages[2]
    assert pages[0]["attribution"]["source"]["name"] == "MusicBrainz"
    assert client_for(ann).post(URL, {}, format="json").status_code == 405


def test_dr13_blocked_users_ratings_do_not_count_towards_popularity(
    client_for: ClientFactory, make_user: ProfileFactory, make_album: AlbumFactory
) -> None:
    first, second = make_album(1), make_album(2)
    spammers = [make_user(f"spam{number}") for number in range(2)]
    for user in spammers:
        path = f"/api/v1/albums/{first.id}/rating"
        client_for(user).put(path, {"value": 5}, format="json")
    path = f"/api/v1/albums/{second.id}/rating"
    client_for(make_user("ann")).put(path, {"value": 2}, format="json")
    assert ids(client_for().get(URL).json())[0] == str(first.id)

    for user in spammers:
        status_event(user, "blocked")

    assert ids(client_for().get(URL).json())[0] == str(second.id)


def test_offline_pages_never_point_at_remote_artwork(
    api: APIClient, make_album: AlbumFactory
) -> None:
    Album.objects.filter(pk=make_album().pk).update(cover_url_250="https://example.org/cover")

    assert api.get(URL).json()["items"][0]["cover_url"] is None


def test_a_page_uses_a_fixed_number_of_queries(
    api: APIClient, make_album: AlbumFactory, django_assert_max_num_queries: Any
) -> None:
    for number in range(10):
        album = make_album(number)
        if number % 2:
            rated(album, number, number * 5)

    with django_assert_max_num_queries(4):
        assert len(api.get(URL).json()["items"]) == 10


def top(params: dict[str, Any] | None = None) -> dict[str, Any]:
    return APIClient().get(URL, {"sort": "top_rated", **(params or {})}).json()


def test_top_rated_orders_by_average_before_rating_count(make_album: AlbumFactory) -> None:
    single_ten, many_nines, few_eights = make_album(1), make_album(2), make_album(3)
    rated(single_ten, 1, 10)
    rated(many_nines, 50, 450)
    rated(few_eights, 2, 16)

    body = top()

    assert ids(body) == [str(single_ten.id), str(many_nines.id), str(few_eights.id)]
    assert [item["average"] for item in body["items"]] == [5.0, 4.5, 4.0]


def test_top_rated_compares_unrounded_averages(make_album: AlbumFactory) -> None:
    lower, higher = make_album(1), make_album(2)
    rated(lower, 20, 189)
    rated(higher, 10, 95)

    body = top()

    assert [item["average"] for item in body["items"]] == [4.8, 4.7]
    assert ids(body) == [str(higher.id), str(lower.id)]

    rated(lower, 3, 29)
    rated(higher, 6, 57)
    body = top()
    assert [item["average"] for item in body["items"]] == [4.8, 4.8]
    assert ids(body) == [str(lower.id), str(higher.id)]


def test_top_rated_equal_averages_prefer_more_ratings_then_the_id(
    make_album: AlbumFactory,
) -> None:
    albums = [make_album(number) for number in range(4)]
    rated(albums[0], 2, 16)
    rated(albums[1], 4, 32)
    rated(albums[2], 1, 8)
    rated(albums[3], 1, 8)

    body = top()

    tied = sorted(albums[2:], key=lambda album: album.id.bytes, reverse=True)
    assert ids(body) == [str(album.id) for album in (albums[1], albums[0], *tied)]


def test_top_rated_excludes_unrated_albums(make_album: AlbumFactory) -> None:
    rated_album = rated(make_album(1), 1, 2)
    make_album(2)
    AlbumRatingStats.objects.filter(album=make_album(3)).delete()
    rated(make_album(4), 0, 0)

    body = top()

    assert ids(body) == [str(rated_album.id)]
    assert body["total"] == 1


def test_top_rated_with_no_ratings_is_an_empty_page(make_album: AlbumFactory) -> None:
    make_album(1)

    body = top()

    assert (body["items"], body["total"], body["page"], body["size"]) == ([], 0, 1, 20)


@pytest.mark.parametrize("size", [1, 2, 3, 5])
def test_top_rated_pages_are_deterministic_and_complete(
    make_album: AlbumFactory, size: int
) -> None:
    for number in range(9):
        rated(make_album(number), 1 + number % 3, 2 * (1 + number % 3) * (1 + number % 2))
    whole = ids(top({"size": 50}))

    pages = [top({"size": size, "page": page}) for page in range(1, 11)]

    assert [album for page in pages for album in ids(page)] == whole
    assert len(set(whole)) == 9
    assert {page["total"] for page in pages} == {9}
    assert ids(top({"size": 50})) == whole


def test_popular_ordering_is_unchanged_by_the_top_rated_option(make_album: AlbumFactory) -> None:
    single_ten, many_nines = make_album(1), make_album(2)
    rated(single_ten, 1, 10)
    rated(many_nines, 50, 450)
    unrated = make_album(3)

    default = ids(APIClient().get(URL).json())
    popular = ids(APIClient().get(URL, {"sort": "popular"}).json())

    assert default == popular == [str(many_nines.id), str(single_ten.id), str(unrated.id)]
    assert ids(top()) == [str(single_ten.id), str(many_nines.id)]


def test_top_rated_follows_rating_edits_and_deletions(
    client_for: ClientFactory, make_user: ProfileFactory, make_album: AlbumFactory
) -> None:
    first, second = make_album(1), make_album(2)
    ann, ben = make_user("ann"), make_user("ben")
    for album, value in ((first, 4.5), (second, 4)):
        client_for(ann).put(f"/api/v1/albums/{album.id}/rating", {"value": value}, format="json")
    assert ids(top()) == [str(first.id), str(second.id)]

    client_for(ann).put(f"/api/v1/albums/{first.id}/rating", {"value": 3}, format="json")
    assert ids(top()) == [str(second.id), str(first.id)]

    client_for(ben).put(f"/api/v1/albums/{first.id}/rating", {"value": 5}, format="json")
    assert ids(top()) == [str(first.id), str(second.id)]

    client_for(ann).delete(f"/api/v1/albums/{second.id}/rating")
    assert ids(top()) == [str(first.id)]


def test_dr13_blocked_users_ratings_do_not_count_towards_top_rated(
    client_for: ClientFactory, make_user: ProfileFactory, make_album: AlbumFactory
) -> None:
    first, second = make_album(1), make_album(2)
    spammer, fan = make_user("spam"), make_user("fan")
    client_for(spammer).put(f"/api/v1/albums/{first.id}/rating", {"value": 5}, format="json")
    client_for(fan).put(f"/api/v1/albums/{first.id}/rating", {"value": 1}, format="json")
    client_for(fan).put(f"/api/v1/albums/{second.id}/rating", {"value": 2}, format="json")
    assert ids(top()) == [str(first.id), str(second.id)]

    status_event(spammer, "blocked")
    assert ids(top()) == [str(second.id), str(first.id)]

    status_event(spammer, "active", minutes=1)
    assert ids(top()) == [str(first.id), str(second.id)]


def test_top_rated_page_uses_a_fixed_number_of_queries(
    api: APIClient, make_album: AlbumFactory, django_assert_max_num_queries: Any
) -> None:
    for number in range(10):
        rated(make_album(number), number + 1, (number + 1) * (number % 10 + 1))

    with django_assert_max_num_queries(2):
        assert len(api.get(URL, {"sort": "top_rated"}).json()["items"]) == 10
