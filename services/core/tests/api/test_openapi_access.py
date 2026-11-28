from __future__ import annotations

import uuid
from collections.abc import Iterator
from typing import Any

import pytest
from django.core.exceptions import ImproperlyConfigured
from django.urls import path
from drf_spectacular.generators import SchemaGenerator
from drf_spectacular.utils import extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from tests.api.conftest import ClientFactory

from musicbox_core.apps.users.models import UserProfile

BEARER = {"bearerAuth": []}
PROBLEM = "#/components/schemas/Problem"


def _schema() -> dict[str, Any]:
    document: dict[str, Any] = SchemaGenerator().get_schema(request=None, public=True)
    return document


def _operations(document: dict[str, Any]) -> Iterator[tuple[str, str, dict[str, Any]]]:
    for route, item in document["paths"].items():
        for method, operation in item.items():
            yield route, method, operation


@pytest.fixture(scope="module")
def schema() -> dict[str, Any]:
    return _schema()


@pytest.fixture(scope="module")
def by_id(schema: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {op["operationId"]: op for _, _, op in _operations(schema)}


def _problem_ref(operation: dict[str, Any], status: str) -> str:
    content = operation["responses"][status]["content"]
    ref: str = content["application/problem+json"]["schema"]["$ref"]
    return ref


@pytest.mark.parametrize("operation_id", ["albums_search", "discover_albums_list"])
def test_c01_c06_truly_public_operations_need_no_token(
    by_id: dict[str, dict[str, Any]], operation_id: str
) -> None:
    operation = by_id[operation_id]

    assert operation["security"] == []
    assert operation["x-access"] == "public"


@pytest.mark.parametrize(
    "operation_id",
    ["albums_retrieve", "users_retrieve", "user_diary_list", "feed_explore", "posts_retrieve"],
)
def test_guest_readable_operations_with_viewer_fields_take_an_optional_token(
    by_id: dict[str, dict[str, Any]], operation_id: str
) -> None:
    operation = by_id[operation_id]

    assert operation["security"] == [BEARER, {}]
    assert operation["x-access"] == "optional"
    assert _problem_ref(operation, "401") == PROBLEM


@pytest.mark.parametrize(
    "operation_id",
    [
        "feed_home",
        "posts_create",
        "album_reviews_create",
        "albums_rating_update",
        "post_like_create",
    ],
)
def test_f01_and_writes_require_a_bearer_token(
    by_id: dict[str, dict[str, Any]], operation_id: str
) -> None:
    operation = by_id[operation_id]

    assert operation["security"] == [BEARER]
    assert _problem_ref(operation, "401") == PROBLEM


@pytest.mark.parametrize(
    "operation_id",
    ["reviews_partial_update", "posts_destroy", "diary_entries_partial_update", "comments_destroy"],
)
def test_r06_r07_owner_operations_document_403(
    by_id: dict[str, dict[str, Any]], operation_id: str
) -> None:
    operation = by_id[operation_id]

    assert operation["security"] == [BEARER]
    assert operation["x-access"] == "owner"
    assert _problem_ref(operation, "403") == PROBLEM
    assert "only the owner" in operation["description"]


@pytest.mark.parametrize(
    "operation_id", ["moderation_hide", "moderation_restore", "moderation_log_list"]
)
def test_m01_m02_admin_operations_describe_the_moderation_permission(
    by_id: dict[str, dict[str, Any]], operation_id: str
) -> None:
    operation = by_id[operation_id]

    assert operation["security"] == [BEARER]
    assert operation["x-access"] == "moderator"
    assert {"401", "403"} <= set(operation["responses"])
    assert "content:moderate" in operation["description"]


def test_every_operation_declares_access_and_documents_problem_errors(
    schema: dict[str, Any],
) -> None:
    assert "Problem" in schema["components"]["schemas"]
    for _, _, operation in _operations(schema):
        assert operation["x-access"] in {"public", "optional", "user", "owner", "moderator"}
        for status, response in operation["responses"].items():
            if status.startswith(("4", "5")):
                assert _problem_ref({"responses": {status: response}}, status) == PROBLEM


def test_documented_conflicts_match_the_service_errors(by_id: dict[str, dict[str, Any]]) -> None:
    assert "review_exists" in by_id["album_reviews_create"]["responses"]["409"]["description"]
    assert "content_hidden" in by_id["posts_partial_update"]["responses"]["409"]["description"]
    assert "503" in by_id["albums_retrieve_by_mbid"]["responses"]


class _Undeclared(APIView):
    @extend_schema(responses={204: None}, operation_id="undeclared")
    def get(self, request: Request) -> Response:
        return Response(status=204)


def test_an_operation_without_an_access_level_fails_schema_generation() -> None:
    generator = SchemaGenerator(patterns=[path("api/v1/undeclared", _Undeclared.as_view())])

    with pytest.raises(ImproperlyConfigured, match="undeclared"):
        generator.get_schema(request=None, public=True)


def _concrete(route: str) -> str:
    values = {
        "{content_type}": "posts",
        "{username}": "nobody",
        "{mbid}": str(uuid.uuid4()),
    }
    for placeholder, value in values.items():
        route = route.replace(placeholder, value)
    while "{" in route:
        start, end = route.index("{"), route.index("}")
        route = route[:start] + str(uuid.uuid4()) + route[end + 1 :]
    return route


def _call(client: Any, method: str, route: str) -> Any:
    return getattr(client, method)(_concrete(route), {}, format="json")


@pytest.mark.django_db
def test_runtime_rejects_guests_wherever_the_schema_requires_a_token(
    schema: dict[str, Any], client_for: ClientFactory
) -> None:
    guest = client_for()
    checked = 0
    for route, method, operation in _operations(schema):
        if operation["security"] != [BEARER]:
            continue
        response = _call(guest, method, route)
        assert response.status_code == 401, (method, route, response.status_code)
        checked += 1
    assert checked >= 25


@pytest.mark.django_db
def test_runtime_never_asks_guests_for_a_token_on_guest_readable_operations(
    schema: dict[str, Any], client_for: ClientFactory
) -> None:
    guest = client_for()
    for route, method, operation in _operations(schema):
        if operation["x-access"] not in {"public", "optional"}:
            continue
        response = _call(guest, "get", route)
        assert response.status_code != 401, (method, route)


@pytest.mark.django_db
def test_m01_m02_runtime_rejects_users_without_the_moderation_permission(
    schema: dict[str, Any], client_for: ClientFactory, ann: UserProfile
) -> None:
    user = client_for(ann)
    for route, method, operation in _operations(schema):
        if operation["x-access"] != "moderator":
            continue
        response = _call(user, method, route)
        assert response.status_code == 403, (method, route)


@pytest.mark.django_db
def test_r06_r07_runtime_rejects_non_owners_on_owner_operations(
    client_for: ClientFactory, ann: UserProfile, ben: UserProfile
) -> None:
    created = client_for(ann).post("/api/v1/posts", {"body": "mine"}, format="json")
    assert created.status_code == 201
    post_id = created.json()["id"]
    intruder = client_for(ben)

    edited = intruder.patch(f"/api/v1/posts/{post_id}", {"body": "theirs"}, format="json")
    deleted = intruder.delete(f"/api/v1/posts/{post_id}")

    assert edited.status_code == 403
    assert deleted.status_code == 403
    assert edited["Content-Type"] == "application/problem+json"
