from __future__ import annotations

from typing import Any

import pytest
from rest_framework.test import APIClient
from tests.api.conftest import ClientFactory
from tests.conftest import ProfileFactory

from musicbox_core.apps.users.models import UserProfile

pytestmark = pytest.mark.django_db

URL = "/api/v1/users"


def usernames(body: Any) -> list[str]:
    return [item["username"] for item in body["items"]]


def test_us012_matches_username_and_display_name_prefixes(
    api: APIClient, make_user: ProfileFactory
) -> None:
    make_user("annie", display_name="Annie")
    make_user("zed", display_name="Annabel Lee")
    make_user("joanne", display_name="Joanne")

    body = api.get(URL, {"q": "ann"}).json()

    assert usernames(body) == ["annie", "zed"]
    assert body["total"] == 2


def test_us012_exact_username_first_then_username_prefixes_then_display_names(
    api: APIClient, make_user: ProfileFactory
) -> None:
    make_user("aaa_display", display_name="Ann Display")
    make_user("annb", display_name="Zoe")
    make_user("ann", display_name="Zara")
    make_user("anna", display_name="Yan")
    make_user("abc_display", display_name="Anne Other")

    body = api.get(URL, {"q": "ANN"}).json()

    assert usernames(body) == ["ann", "anna", "annb", "aaa_display", "abc_display"]


def test_us012_display_names_match_case_and_accent_insensitively(
    api: APIClient, make_user: ProfileFactory
) -> None:
    make_user("bjork_fan", display_name="Björk Fan")

    assert usernames(api.get(URL, {"q": "bjo"}).json()) == ["bjork_fan"]
    assert usernames(api.get(URL, {"q": "BJÖ"}).json()) == ["bjork_fan"]


def test_us012_matches_only_at_the_start_of_a_name(
    api: APIClient, make_user: ProfileFactory
) -> None:
    make_user("joanne", display_name="Joanne")

    assert api.get(URL, {"q": "anne"}).json()["total"] == 0


@pytest.mark.parametrize("query", ["%%", "a%", "__", "a_"])
def test_us012_percent_and_underscore_are_matched_literally(
    api: APIClient, make_user: ProfileFactory, query: str
) -> None:
    make_user("abc", display_name="Abc")
    make_user("a_b", display_name="Underscore")

    expected = ["a_b"] if query == "a_" else []
    assert usernames(api.get(URL, {"q": query}).json()) == expected


def test_us012_query_is_trimmed(api: APIClient, make_user: ProfileFactory) -> None:
    make_user("ann")

    assert usernames(api.get(URL, {"q": "  an  "}).json()) == ["ann"]


@pytest.mark.parametrize(
    "params",
    [
        {},
        {"q": ""},
        {"q": "a"},
        {"q": "  a  "},
        {"q": "a" * 51},
        {"q": "ann", "page": 0},
        {"q": "ann", "page": "x"},
        {"q": "ann", "size": 0},
        {"q": "ann", "size": 21},
    ],
)
def test_us012_invalid_parameters_are_422(api: APIClient, params: Any) -> None:
    response = api.get(URL, params)

    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"


def test_us012_query_of_fifty_characters_is_accepted(api: APIClient) -> None:
    assert api.get(URL, {"q": "a" * 50}).status_code == 200


def test_us012_pages_are_complete_ordered_and_report_the_total(
    api: APIClient, make_user: ProfileFactory
) -> None:
    for number in range(7):
        make_user(f"user{number}")
    whole = usernames(api.get(URL, {"q": "user"}).json())

    pages = [api.get(URL, {"q": "user", "size": 3, "page": page}).json() for page in (1, 2, 3, 4)]

    assert [name for page in pages for name in usernames(page)] == whole
    assert whole == sorted(whole)
    assert [len(page["items"]) for page in pages] == [3, 3, 1, 0]
    assert {(page["total"], page["size"]) for page in pages} == {(7, 3)}
    assert [page["page"] for page in pages] == [1, 2, 3, 4]


def test_us012_default_page_size_is_twenty(api: APIClient, make_user: ProfileFactory) -> None:
    for number in range(21):
        make_user(f"user{number:02d}")

    body = api.get(URL, {"q": "user"}).json()

    assert (len(body["items"]), body["size"], body["total"], body["page"]) == (20, 20, 21, 1)


def test_c05_deleted_users_are_hidden_from_everyone(
    client_for: ClientFactory, make_user: ProfileFactory, root: UserProfile
) -> None:
    make_user("gone", status="deleted")

    for client in (client_for(), client_for(make_user("ann")), client_for(root, role="ADMIN")):
        assert client.get(URL, {"q": "gone"}).json()["total"] == 0


def test_c05_p02_blocked_users_are_listed_only_for_admins_and_marked(
    client_for: ClientFactory, make_user: ProfileFactory, root: UserProfile
) -> None:
    make_user("bad", status="blocked")
    make_user("badger")
    user = make_user("ann")

    assert usernames(client_for().get(URL, {"q": "bad"}).json()) == ["badger"]
    assert usernames(client_for(user).get(URL, {"q": "bad"}).json()) == ["badger"]
    admin_body = client_for(root, role="ADMIN").get(URL, {"q": "bad"}).json()
    assert [(item["username"], item["status"]) for item in admin_body["items"]] == [
        ("bad", "blocked"),
        ("badger", "active"),
    ]


def test_p03_results_carry_only_public_fields(api: APIClient, make_user: ProfileFactory) -> None:
    user = make_user("ann", bio="Private-ish bio", avatar_url="/media/avatars/a.webp")

    item = api.get(URL, {"q": "ann"}).json()["items"][0]

    assert item == {
        "user_id": str(user.user_id),
        "username": "ann",
        "display_name": "Ann",
        "avatar_url": "/media/avatars/a.webp",
        "status": "active",
    }


def test_p03_searching_for_an_email_address_finds_nobody(
    api: APIClient, make_user: ProfileFactory
) -> None:
    make_user("ann")

    assert api.get(URL, {"q": "ann@example.com"}).json()["total"] == 0


def test_us012_search_is_not_shadowed_by_a_user_named_search(
    api: APIClient, make_user: ProfileFactory
) -> None:
    make_user("search")

    assert api.get("/api/v1/users/search").json()["username"] == "search"
    assert usernames(api.get(URL, {"q": "search"}).json()) == ["search"]


def test_us012_a_page_uses_a_fixed_number_of_queries(
    api: APIClient, make_user: ProfileFactory, django_assert_max_num_queries: Any
) -> None:
    for number in range(20):
        make_user(f"user{number:02d}")

    with django_assert_max_num_queries(2):
        assert len(api.get(URL, {"q": "user"}).json()["items"]) == 20


def test_us012_a_page_past_the_end_skips_the_page_query(
    api: APIClient, make_user: ProfileFactory, django_assert_max_num_queries: Any
) -> None:
    make_user("ann")

    with django_assert_max_num_queries(1):
        body = api.get(URL, {"q": "ann", "page": 5}).json()
    assert (body["items"], body["total"]) == ([], 1)
