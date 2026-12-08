from django.urls import path

from musicbox_core.apps.profiles.api.views import PublicProfileView, UserSearchView

urlpatterns = [
    path("users", UserSearchView.as_view(), name="user-search"),
    path("users/<str:username>", PublicProfileView.as_view(), name="public-profile"),
]
