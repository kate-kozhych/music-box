from __future__ import annotations

import datetime as dt
import uuid
from typing import Any

import pytest
from rest_framework.test import APIClient
from tests.api.conftest import ClientFactory
from tests.api.test_catalog_api import Install, StubProvider, live
from tests.conftest import ProfileFactory

from musicbox_core.apps.catalog import provider as provider_module
from musicbox_core.apps.catalog.models import (
    Album,
    AlbumArtist,
    AlbumRatingStats,
    Artist,
    DatePrecision,
    PrimaryType,
)
from musicbox_core.apps.catalog.selectors import ARTIST_ALBUM_LIMIT

pytestmark = pytest.mark.django_db

__all__ = ["live"]


def url(artist: Artist | str) -> str:
    return f"/api/v1/artists/{artist.id if isinstance(artist, Artist) else artist}"


def make_artist(name: str = "Björk", **fields: Any) -> Artist:
    return Artist.objects.create(mbid=str(uuid.uuid4()), name=name, sort_name=name, **fields)


def credited(
    artist: Artist,
    title: str,
    *,
    date: dt.date | None = None,
    precision: str = DatePrecision.DAY,
    primary_type: str = PrimaryType.ALBUM,
    credit: str | None = None,
    position: int = 0,
) -> Album:
    album = Album.objects.create(
        mbid=str(uuid.uuid4()),
        title=title,
        primary_type=primary_type,
        artist_credit=credit or artist.name,
        first_release_date=date,
        date_precision=precision if date else None,
    )
    AlbumArtist.objects.create(album=album, position=position, artist=artist)
    return album


def titles(body: Any) -> list[str]:
    return [album["title"] for album in body["albums"]]


def test_us015_ac1_artist_page_lists_the_stored_albums_and_eps_with_their_card_fields(
    api: APIClient,
) -> None:
    artist = make_artist(type="Person", country="IS", disambiguation="Icelandic singer")
    homogenic = credited(artist, "Homogenic", date=dt.date(1997, 9, 22))
    credited(artist, "Family Tree", date=dt.date(2002, 1, 1), primary_type=PrimaryType.EP)
    AlbumRatingStats.objects.create(album=homogenic, rating_count=3, rating_sum=25)
    credited(make_artist("Someone Else"), "Not Hers", date=dt.date(1990, 1, 1))

    response = api.get(url(artist))

    assert response.status_code == 200
    body = response.json()
    assert {key: body[key] for key in ("id", "mbid", "name", "sort_name")} == {
        "id": str(artist.id),
        "mbid": artist.mbid,
        "name": "Björk",
        "sort_name": "Björk",
    }
    assert (body["type"], body["country"], body["disambiguation"]) == (
        "Person",
        "IS",
        "Icelandic singer",
    )
    assert titles(body) == ["Homogenic", "Family Tree"]
    assert body["albums"][0] == {
        "id": str(homogenic.id),
        "mbid": homogenic.mbid,
        "title": "Homogenic",
        "artist_credit": "Björk",
        "year": 1997,
        "type": "ALBUM",
        "release_date": "1997-09-22",
        "release_date_precision": "DAY",
        "cover_url": None,
        "average": 4.2,
        "rating_count": 3,
    }
    assert body["albums"][1]["type"] == "EP"
    assert (body["albums"][1]["average"], body["albums"][1]["rating_count"]) == (None, 0)
    assert body["albums_truncated"] is False


def test_us015_collaborations_list_the_album_once_with_the_full_credit(api: APIClient) -> None:
    first, second = make_artist("A"), make_artist("B")
    duo = credited(first, "Duo", credit="A & B", date=dt.date(2000, 1, 1))
    AlbumArtist.objects.create(album=duo, position=1, artist=second)

    for artist in (first, second):
        body = api.get(url(artist)).json()
        assert [(a["title"], a["artist_credit"]) for a in body["albums"]] == [("Duo", "A & B")]


def test_us015_albums_are_oldest_first_with_unknown_dates_last_and_stable_ties(
    api: APIClient,
) -> None:
    artist = make_artist()
    credited(artist, "Undated B")
    credited(artist, "Undated A")
    credited(artist, "Later", date=dt.date(2001, 5, 1), precision=DatePrecision.MONTH)
    credited(artist, "Same Day Z", date=dt.date(1995, 1, 1), precision=DatePrecision.YEAR)
    credited(artist, "Same Day A", date=dt.date(1995, 1, 1), precision=DatePrecision.YEAR)
    twin_one = credited(artist, "Twin", date=dt.date(1999, 1, 1), precision=DatePrecision.YEAR)
    twin_two = credited(artist, "Twin", date=dt.date(1999, 1, 1), precision=DatePrecision.YEAR)

    body = api.get(url(artist)).json()

    assert titles(body) == [
        "Same Day A",
        "Same Day Z",
        "Twin",
        "Twin",
        "Later",
        "Undated A",
        "Undated B",
    ]
    twins = [album["id"] for album in body["albums"] if album["title"] == "Twin"]
    assert twins == [str(a.id) for a in sorted((twin_one, twin_two), key=lambda a: a.id.bytes)]
    later = body["albums"][4]
    assert (later["release_date"], later["release_date_precision"], later["year"]) == (
        "2001-05",
        "MONTH",
        2001,
    )
    undated = body["albums"][-1]
    assert (undated["release_date"], undated["release_date_precision"], undated["year"]) == (
        None,
        None,
        None,
    )
    assert api.get(url(artist)).json() == body


def test_us015_at_most_one_hundred_albums_are_listed_and_the_cut_is_flagged(
    api: APIClient,
) -> None:
    artist = make_artist()
    for number in range(ARTIST_ALBUM_LIMIT + 1):
        credited(artist, f"Album {number:03d}", date=dt.date(1900 + number, 1, 1))

    body = api.get(url(artist)).json()

    assert len(body["albums"]) == ARTIST_ALBUM_LIMIT
    assert body["albums"][-1]["title"] == f"Album {ARTIST_ALBUM_LIMIT - 1:03d}"
    assert body["albums_truncated"] is True


def test_us015_exactly_one_hundred_albums_are_not_flagged_as_truncated(api: APIClient) -> None:
    artist = make_artist()
    for number in range(ARTIST_ALBUM_LIMIT):
        credited(artist, f"Album {number:03d}")

    body = api.get(url(artist)).json()

    assert (len(body["albums"]), body["albums_truncated"]) == (ARTIST_ALBUM_LIMIT, False)


def test_us015_an_artist_without_stored_albums_has_an_empty_list(api: APIClient) -> None:
    body = api.get(url(make_artist())).json()

    assert (body["albums"], body["albums_truncated"]) == ([], False)


def test_us015_ac4_unknown_artist_is_404_unknown_artist(api: APIClient) -> None:
    response = api.get(url(str(uuid.uuid4())))

    assert response.status_code == 404
    assert response["Content-Type"].startswith("application/problem+json")
    assert response.json()["code"] == "unknown_artist"


@pytest.mark.parametrize("bad", ["not-a-uuid", "123"])
def test_us015_ac4_malformed_artist_id_is_404_like_albums(api: APIClient, bad: str) -> None:
    artist_response = api.get(url(bad))
    album_response = api.get(f"/api/v1/albums/{bad}")

    assert artist_response.status_code == album_response.status_code == 404
    assert artist_response.json()["code"] == album_response.json()["code"] == "not_found"


def test_fr023_artist_page_carries_attribution_and_the_musicbrainz_artist_link(
    api: APIClient,
) -> None:
    artist = make_artist()

    body = api.get(url(artist)).json()

    assert body["source"] == {
        "name": "MusicBrainz",
        "url": f"https://musicbrainz.org/artist/{artist.mbid}",
    }
    assert body["attribution"]["source"]["name"] == "MusicBrainz"
    assert body["attribution"]["text"] == "Music metadata from MusicBrainz."


def test_c02_everyone_sees_the_same_artist_page_and_nobody_can_write(
    client_for: ClientFactory, make_user: ProfileFactory
) -> None:
    artist = make_artist()
    credited(artist, "Homogenic")
    user, admin = make_user("ann"), make_user("root")

    pages = [
        client.get(url(artist)).json()
        for client in (client_for(), client_for(user), client_for(admin, role="ADMIN"))
    ]

    assert pages[0] == pages[1] == pages[2]
    for method in ("post", "put", "patch", "delete"):
        response = getattr(client_for(admin, role="ADMIN"), method)(url(artist), {}, format="json")
        assert response.status_code == 405


def test_us015_ac3_the_page_uses_a_fixed_number_of_queries(
    api: APIClient, django_assert_max_num_queries: Any
) -> None:
    artist = make_artist()
    for number in range(30):
        album = credited(artist, f"Album {number:02d}")
        if number % 2:
            AlbumRatingStats.objects.create(album=album, rating_count=1, rating_sum=number % 10 + 1)

    with django_assert_max_num_queries(2):
        assert len(api.get(url(artist)).json()["albums"]) == 30


def test_us015_ac3_offline_artist_page_opens_no_outbound_connection(
    api: APIClient, monkeypatch: pytest.MonkeyPatch, settings: Any
) -> None:
    settings.MUSICBOX_CATALOG_MODE = "offline"
    provider_module.get_provider.cache_clear()
    artist = make_artist()
    credited(artist, "Homogenic")

    def refuse(*args: Any, **kwargs: Any) -> Any:
        raise AssertionError("The artist page opened an outbound connection.")

    with monkeypatch.context() as guard:
        for target in ("httpx.Client.send", "httpx.Client.__init__"):
            guard.setattr(target, refuse)
        for target in ("socket.create_connection", "socket.getaddrinfo"):
            guard.setattr(target, refuse)

        assert api.get(url(artist)).status_code == 200
        assert api.get(url(str(uuid.uuid4()))).status_code == 404


def test_us015_live_mode_lists_only_local_albums_and_never_asks_musicbrainz(
    api: APIClient, live: Install
) -> None:
    provider = live(StubProvider())
    artist = make_artist()
    credited(artist, "Homogenic")

    body = api.get(url(artist)).json()

    assert titles(body) == ["Homogenic"]
    assert (provider.lookups, provider.searches) == (0, 0)


def test_us015_album_credit_names_link_to_artist_pages_with_join_phrases(api: APIClient) -> None:
    first, second = make_artist("A"), make_artist("B")
    duo = credited(first, "Duo", credit="A & B")
    AlbumArtist.objects.filter(album=duo, position=0).update(join_phrase=" & ")
    AlbumArtist.objects.create(album=duo, position=1, artist=second)

    artists = api.get(f"/api/v1/albums/{duo.id}").json()["artists"]

    assert [(a["id"], a["name"], a["join_phrase"]) for a in artists] == [
        (str(first.id), "A", " & "),
        (str(second.id), "B", ""),
    ]
    assert "".join(a["name"] + a["join_phrase"] for a in artists) == "A & B"
    for ref in artists:
        assert api.get(url(ref["id"])).json()["name"] == ref["name"]
