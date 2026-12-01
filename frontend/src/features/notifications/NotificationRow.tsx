import { useState } from "react";
import { Link } from "react-router";

import { useMarkReadApiV1NotificationsNotificationIdReadPostMutation } from "@/api/generated/notificationApi";
import type { Notification } from "@/api/generated/notificationApi";
import { describeProblem, problemKind } from "@/api/problem";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Avatar } from "@/shared/ui/Avatar";

import { actorName, notificationAction, notificationTarget } from "./notificationText";
import styles from "./notifications.module.css";

export function NotificationRow({ notification }: { notification: Notification }) {
  const online = useOnlineStatus();
  const [markRead, { isLoading }] = useMarkReadApiV1NotificationsNotificationIdReadPostMutation();
  const [failure, setFailure] = useState<string | null>(null);
  const href = notificationTarget(notification);
  const name = actorName(notification);
  const action = notificationAction(notification);
  const unread = !notification.read;

  const mark = async (): Promise<boolean> => {
    setFailure(null);
    const result = await markRead({ notificationId: encodeURIComponent(notification.id) });
    if (result.error !== undefined && problemKind(result.error) !== "not_found") {
      setFailure(`Couldn't mark as read: ${describeProblem(result.error).title}.`);
      return false;
    }
    return true;
  };

  const summary = (
    <>
      <span className={styles.who}>{name}</span> {action}
      {notification.target.excerpt ? (
        <span className={styles.excerpt}>“{notification.target.excerpt}”</span>
      ) : null}
    </>
  );

  return (
    <li className={unread ? `${styles.row} ${styles.unread}` : styles.row}>
      <span className={styles.marker} aria-hidden="true" />
      <Avatar
        name={name}
        seed={notification.actor.user_id}
        url={notification.actor.avatar_url ?? null}
        size="sm"
        decorative
      />
      <div className={styles.body}>
        {unread && <span className={styles.newLabel}>New</span>}
        {href === null ? (
          <p className={styles.summary}>
            {summary}
            <span className={styles.unavailable}> (no longer available)</span>
          </p>
        ) : (
          <Link
            to={href}
            className={styles.summary}
            onClick={() => {
              if (unread) {
                void mark();
              }
            }}
          >
            {summary}
            {unread && <span className="visually-hidden"> (unread)</span>}
          </Link>
        )}
        <time className={styles.time} dateTime={notification.created_at}>
          {formatShortDate(notification.created_at)}
        </time>
        {failure !== null && (
          <p className={styles.error} role="alert">
            {failure}
          </p>
        )}
      </div>
      {unread && (
        <button
          type="button"
          className={styles.markButton}
          disabled={isLoading || !online}
          onClick={() => {
            void mark();
          }}
        >
          Mark as read
          <span className="visually-hidden">
            : {name} {action}
          </span>
        </button>
      )}
    </li>
  );
}
