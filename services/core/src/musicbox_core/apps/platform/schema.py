from __future__ import annotations

from collections.abc import Callable, Mapping
from enum import StrEnum
from typing import Any, TypeVar

from django.core.exceptions import ImproperlyConfigured
from drf_spectacular.extensions import OpenApiAuthenticationExtension
from drf_spectacular.openapi import AutoSchema
from drf_spectacular.plumbing import ResolvedComponent

from musicbox_common.errors import PROBLEM_CONTENT_TYPE, problem_schema

Handler = TypeVar("Handler", bound=Callable[..., Any])

ACCESS_ATTRIBUTE = "musicbox_access"
BEARER_SCHEME = "bearerAuth"
PROBLEM_COMPONENT = "Problem"


class JwtAuthenticationScheme(OpenApiAuthenticationExtension):  # type: ignore[no-untyped-call]
    target_class = "musicbox_core.apps.platform.authentication.JwtAuthentication"
    name = BEARER_SCHEME

    def get_security_definition(self, auto_schema: Any) -> dict[str, str]:
        return {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}


class Access(StrEnum):
    PUBLIC = "public"
    OPTIONAL = "optional"
    USER = "user"
    OWNER = "owner"
    MODERATOR = "moderator"


_BEARER: dict[str, list[str]] = {BEARER_SCHEME: []}

_SECURITY: dict[Access, list[dict[str, list[str]]]] = {
    Access.PUBLIC: [],
    Access.OPTIONAL: [_BEARER, {}],
    Access.USER: [_BEARER],
    Access.OWNER: [_BEARER],
    Access.MODERATOR: [_BEARER],
}

_ACCESS_NOTES = {
    Access.PUBLIC: "Access: anyone. No token is needed and the response is the same for every viewer.",
    Access.OPTIONAL: (
        "Access: anyone. A bearer token is optional; with one, viewer-specific fields are "
        "filled in and content visible only to that viewer is included."
    ),
    Access.USER: "Access: signed-in users. A bearer token is required.",
    Access.OWNER: (
        "Access: signed-in users. A bearer token is required and only the owner of the "
        "resource may perform this operation."
    ),
    Access.MODERATOR: (
        "Access: administrators. A bearer token is required and the caller must hold the "
        "content:moderate permission (Admin role)."
    ),
}

_REJECTED_BEARER = "A bearer token was sent and it is malformed, invalid, expired or revoked."

_UNAUTHORIZED = {
    Access.PUBLIC: _REJECTED_BEARER,
    Access.OPTIONAL: _REJECTED_BEARER,
    Access.USER: "A valid bearer token is required.",
    Access.OWNER: "A valid bearer token is required.",
    Access.MODERATOR: "A valid bearer token is required.",
}

_FORBIDDEN = {
    Access.OWNER: "The caller is not the owner of the resource.",
    Access.MODERATOR: "The caller does not hold the content:moderate permission.",
}

_NOT_FOUND = "The resource does not exist, was removed, or is not visible to this viewer."
_INVALID = "The request is invalid (validation_error or unknown_field)."


def access(level: Access, errors: Mapping[int, str] | None = None) -> Callable[[Handler], Handler]:
    def mark(handler: Handler) -> Handler:
        setattr(handler, ACCESS_ATTRIBUTE, (level, dict(errors or {})))
        return handler

    return mark


class MusicboxAutoSchema(AutoSchema):
    def get_operation(
        self, path: str, path_regex: str, path_prefix: str, method: str, registry: Any
    ) -> dict[str, Any] | None:
        operation: dict[str, Any] | None = super().get_operation(
            path, path_regex, path_prefix, method, registry
        )
        if operation is None:
            return None
        level, extra_errors = self._declared_access(operation["operationId"])
        operation["security"] = _SECURITY[level]
        operation["x-access"] = level.value
        operation["description"] = "\n\n".join(
            part for part in (operation.get("description"), _ACCESS_NOTES[level]) if part
        )
        self._register_problem()
        errors = {**self._derived_errors(operation, level), **extra_errors}
        responses = operation["responses"]
        for status in sorted(errors):
            responses.setdefault(str(status), _problem_response(errors[status]))
        operation["responses"] = dict(sorted(responses.items()))
        return operation

    def _declared_access(self, operation_id: str) -> tuple[Access, dict[int, str]]:
        handler = getattr(self.view, self.method.lower(), None)
        declared = getattr(handler, ACCESS_ATTRIBUTE, None)
        if declared is None:
            raise ImproperlyConfigured(f"Operation {operation_id} declares no access level.")
        level, errors = declared
        return level, errors

    def _derived_errors(self, operation: dict[str, Any], level: Access) -> dict[int, str]:
        errors: dict[int, str] = {}
        errors[401] = _UNAUTHORIZED[level]
        if level in _FORBIDDEN:
            errors[403] = _FORBIDDEN[level]
        parameters = operation.get("parameters", [])
        if any(p.get("in") == "path" for p in parameters):
            errors[404] = _NOT_FOUND
        if "requestBody" in operation or any(p.get("in") == "query" for p in parameters):
            errors[422] = _INVALID
        return errors

    def _register_problem(self) -> None:
        self.registry.register_on_missing(
            ResolvedComponent(  # type: ignore[no-untyped-call]
                name=PROBLEM_COMPONENT,
                type=ResolvedComponent.SCHEMA,
                object=PROBLEM_COMPONENT,
                schema=problem_schema(),
            )
        )


def _problem_response(description: str) -> dict[str, Any]:
    return {
        "description": description,
        "content": {
            PROBLEM_CONTENT_TYPE: {"schema": {"$ref": f"#/components/schemas/{PROBLEM_COMPONENT}"}}
        },
    }
