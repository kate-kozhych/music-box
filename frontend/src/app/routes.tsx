import { Navigate } from "react-router";
import type { RouteObject } from "react-router";

import { AppLayout } from "@/app/layout/AppLayout";
import { MyDiaryRedirect } from "@/app/pages/MyDiaryRedirect";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { RouteErrorPage } from "@/app/pages/RouteErrorPage";
import { GuestOnly, RequireAdmin, RequireAuth } from "@/app/routing/guards";
import { AlbumPage } from "@/features/catalog/AlbumPage";
import { DiscoverPage } from "@/features/catalog/DiscoverPage";
import { ExplorePage } from "@/features/feed/ExplorePage";
import { HomeFeedPage } from "@/features/feed/HomeFeedPage";
import { MbidAlbumPage } from "@/features/catalog/MbidAlbumPage";
import { ProfilePage } from "@/features/profiles/ProfilePage";
import { LoadingState } from "@/shared/ui/States";

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    hydrateFallbackElement: <LoadingState label="Opening musicbox" />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DiscoverPage /> },
      { path: "explore", element: <ExplorePage /> },
      { path: "feed", element: <HomeFeedPage /> },
      {
        path: "search",
        lazy: () =>
          import("@/features/catalog/SearchPage").then((module) => ({
            Component: module.SearchPage,
          })),
      },
      { path: "albums/mbid/:mbid", element: <MbidAlbumPage /> },
      { path: "albums/:albumId", element: <AlbumPage /> },
      {
        path: "artists/:artistId",
        lazy: () =>
          import("@/features/catalog/ArtistPage").then((module) => ({
            Component: module.ArtistPage,
          })),
      },
      {
        path: "albums/:albumId/reviews",
        lazy: () =>
          import("@/features/reviews/AlbumReviewsPage").then((module) => ({
            Component: module.AlbumReviewsPage,
          })),
      },
      {
        path: "reviews/:reviewId",
        lazy: () =>
          import("@/features/reviews/ReviewDetailPage").then((module) => ({
            Component: module.ReviewDetailPage,
          })),
      },
      {
        path: "diary/:entryId",
        lazy: () =>
          import("@/features/diary/DiaryEntryPage").then((module) => ({
            Component: module.DiaryEntryPage,
          })),
      },
      {
        path: "posts/:postId",
        lazy: () =>
          import("@/features/posts/PostDetailPage").then((module) => ({
            Component: module.PostDetailPage,
          })),
      },
      { path: "u/:username", element: <ProfilePage /> },
      { path: "u/:username/:tab", element: <ProfilePage /> },
      {
        element: <GuestOnly />,
        children: [
          {
            path: "login",
            lazy: () =>
              import("@/features/auth/LoginPage").then((module) => ({
                Component: module.LoginPage,
              })),
          },
          {
            path: "register",
            lazy: () =>
              import("@/features/auth/RegisterPage").then((module) => ({
                Component: module.RegisterPage,
              })),
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "diary", element: <MyDiaryRedirect /> },
          {
            path: "albums/:albumId/write",
            lazy: () =>
              import("@/features/reviews/WriteReviewPage").then((module) => ({
                Component: module.WriteReviewPage,
              })),
          },
          {
            path: "posts/:postId/edit",
            lazy: () =>
              import("@/features/posts/EditPostPage").then((module) => ({
                Component: module.EditPostPage,
              })),
          },
          {
            path: "reviews/:reviewId/edit",
            lazy: () =>
              import("@/features/reviews/EditReviewPage").then((module) => ({
                Component: module.EditReviewPage,
              })),
          },
          {
            path: "notifications",
            lazy: () =>
              import("@/features/notifications/NotificationsPage").then((module) => ({
                Component: module.NotificationsPage,
              })),
          },
          {
            path: "settings",
            lazy: () =>
              import("@/features/settings/SettingsPage").then((module) => ({
                Component: module.SettingsPage,
              })),
          },
          {
            path: "admin",
            element: <RequireAdmin />,
            children: [
              {
                lazy: () =>
                  import("@/features/admin/AdminLayout").then((module) => ({
                    Component: module.AdminLayout,
                  })),
                children: [
                  { index: true, element: <Navigate to="users" replace /> },
                  {
                    path: "users",
                    lazy: () =>
                      import("@/features/admin/AdminUsersPage").then((module) => ({
                        Component: module.AdminUsersPage,
                      })),
                  },
                  {
                    path: "content-log",
                    lazy: () =>
                      import("@/features/admin/ModerationLogPages").then((module) => ({
                        Component: module.ContentLog,
                      })),
                  },
                  {
                    path: "account-log",
                    lazy: () =>
                      import("@/features/admin/ModerationLogPages").then((module) => ({
                        Component: module.AccountLog,
                      })),
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
