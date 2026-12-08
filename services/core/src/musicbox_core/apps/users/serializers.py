from __future__ import annotations

from rest_framework import serializers


class UserSummarySerializer(serializers.Serializer):  # type: ignore[type-arg]
    user_id = serializers.UUIDField()
    username = serializers.CharField()
    display_name = serializers.CharField()
    avatar_url = serializers.CharField(allow_null=True)


class UserSearchItemSerializer(UserSummarySerializer):
    status = serializers.ChoiceField(
        choices=["active", "blocked"],
        help_text="Always active for guests and users; Admins also see blocked users (C05).",
    )


class UserSearchPageSerializer(serializers.Serializer):  # type: ignore[type-arg]
    items = UserSearchItemSerializer(many=True)
    page = serializers.IntegerField()
    size = serializers.IntegerField()
    total = serializers.IntegerField()
