import type { Notification } from "@/api/generated/notificationApi";
import { postPath, profilePath, reviewPath } from "@/shared/paths";

export const BADGE_CAP = 99;

export function unreadLabel(count: number): string {
  return count === 1 ? "1 unread notification" : `${count} unread notifications`;
}

export function badgeText(count: number): string {
  return count > BADGE_CAP ? `${BADGE_CAP}+` : String(count);
}

function contentPath(
  type: string | null | undefined,
  id: string | null | undefined,
): string | null {
  if (!id) {
    return null;
  }
  if (type === "post") {
    return postPath(id);
  }
  if (type === "review") {
    return reviewPath(id);
  }
  return null;
}

export function notificationTarget(notification: Notification): string | null {
  const { target, actor } = notification;
  switch (notification.type) {
    case "FOLLOW":
      return target.type === "user" && actor.username ? profilePath(actor.username) : null;
    case "LIKE":
      return target.type === "comment"
        ? contentPath(target.parent_type, target.parent_id)
        : contentPath(target.type, target.id);
    case "COMMENT":
      return target.type === "comment" ? contentPath(target.parent_type, target.parent_id) : null;
    default:
      return null;
  }
}

function thing(type: string | null | undefined): string {
  if (type === "post") {
    return "post";
  }
  if (type === "review") {
    return "review";
  }
  return "content";
}

export function notificationAction(notification: Notification): string {
  const { target } = notification;
  switch (notification.type) {
    case "FOLLOW":
      return "started following you";
    case "LIKE":
      return target.type === "comment"
        ? `liked your comment on a ${thing(target.parent_type)}`
        : `liked your ${thing(target.type)}`;
    case "COMMENT":
      return `commented on your ${thing(target.parent_type)}`;
    default:
      return "interacted with your content";
  }
}

export function actorName(notification: Notification): string {
  const { actor } = notification;
  return actor.display_name ?? actor.username ?? "Someone";
}
