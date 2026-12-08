from __future__ import annotations

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from musicbox_core.apps.platform.authentication import principal_of
from musicbox_core.apps.platform.schema import Access, access
from musicbox_core.apps.profiles.api.serializers import PublicProfileSerializer
from musicbox_core.apps.profiles.selectors import public_profile
from musicbox_core.apps.users import selectors as users
from musicbox_core.apps.users.serializers import UserSearchPageSerializer


class UserSearchView(APIView):
    @access(Access.OPTIONAL)
    @extend_schema(
        parameters=[
            OpenApiParameter(
                "q", OpenApiTypes.STR, required=True, description="2-50 characters after trimming"
            ),
            OpenApiParameter("page", OpenApiTypes.INT, description="1-based, default 1"),
            OpenApiParameter("size", OpenApiTypes.INT, description="1-20, default 20"),
        ],
        responses=UserSearchPageSerializer,
        operation_id="users_search",
        summary=(
            "Search people by username or display-name prefix "
            "(deleted users never; blocked users only for Admins)"
        ),
        tags=["profiles"],
    )
    def get(self, request: Request) -> Response:
        query = users.validate_search_query(request.query_params.get("q"))
        result = users.search_users(
            query,
            principal_of(request),
            page=users.parse_search_page(request.query_params.get("page")),
            size=users.parse_search_size(request.query_params.get("size")),
        )
        payload = {
            "items": [
                {
                    "user_id": user.user_id,
                    "username": user.username,
                    "display_name": user.display_name,
                    "avatar_url": user.avatar_url,
                    "status": user.status,
                }
                for user in result.items
            ],
            "page": result.page,
            "size": result.size,
            "total": result.total,
        }
        return Response(UserSearchPageSerializer(payload).data)


class PublicProfileView(APIView):
    @access(Access.OPTIONAL)
    @extend_schema(
        responses=PublicProfileSerializer,
        summary="Public profile (guest-readable; blocked users are 404 except for Admins)",
        tags=["profiles"],
    )
    def get(self, request: Request, username: str) -> Response:
        viewer = principal_of(request)
        profile = public_profile(username, viewer)
        user = profile.user
        data = {
            "user_id": user.user_id,
            "username": user.username,
            "display_name": user.display_name,
            "bio": user.bio,
            "avatar_url": user.avatar_url,
            "joined_at": user.joined_at,
            "counts": {
                "ratings": profile.ratings,
                "reviews": profile.reviews,
                "diary_entries": profile.diary_entries,
                "posts": profile.posts,
                "followers": profile.followers,
                "following": profile.following,
            },
            "favourites": {"albums": [], "artists": []},
            "viewer": {"is_self": profile.is_self, "follows": profile.viewer_follows},
        }
        if viewer is not None and viewer.is_admin:
            data["status"] = user.status
        return Response(PublicProfileSerializer(data).data)
