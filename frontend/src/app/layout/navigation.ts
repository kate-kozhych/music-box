import type { SessionUser } from "@/features/auth/authSlice";
import { isAdmin } from "@/features/auth/authSlice";
import type { IconName } from "@/shared/ui/Icon";

export type NavItem = { to: string; label: string; icon: IconName; end?: boolean };

export function profilePath(user: SessionUser): string {
  return `/u/${encodeURIComponent(user.username)}`;
}

export function primaryItems(user: SessionUser | null): NavItem[] {
  const shared: NavItem[] = [
    { to: "/", label: "Discover", icon: "discover", end: true },
    { to: "/explore", label: "Explore", icon: "explore" },
    { to: "/search", label: "Search", icon: "search" },
  ];
  if (user === null) {
    return shared;
  }
  return [
    { to: "/feed", label: "Feed", icon: "feed" },
    ...shared,
    { to: "/diary", label: "Diary", icon: "diary" },
    { to: "/notifications", label: "Notifications", icon: "notifications" },
  ];
}

export function bottomItems(user: SessionUser | null): NavItem[] {
  if (user === null) {
    return [
      { to: "/", label: "Discover", icon: "discover", end: true },
      { to: "/explore", label: "Explore", icon: "explore" },
      { to: "/search", label: "Search", icon: "search" },
      { to: "/login", label: "Log in", icon: "login" },
    ];
  }
  return [
    { to: "/feed", label: "Feed", icon: "feed" },
    { to: "/search", label: "Search", icon: "search" },
    { to: "/diary", label: "Log", icon: "diary" },
    { to: "/notifications", label: "Notifications", icon: "notifications" },
    { to: profilePath(user), label: "Profile", icon: "profile" },
  ];
}

export function accountItems(user: SessionUser): { to: string; label: string }[] {
  return [
    { to: profilePath(user), label: "Your profile" },
    { to: "/settings", label: "Settings" },
    ...(isAdmin(user) ? [{ to: "/admin", label: "Admin moderation" }] : []),
  ];
}
