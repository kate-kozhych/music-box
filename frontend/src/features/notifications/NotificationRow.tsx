import { useState } from "react";
import { Link } from "react-router";

import type { Notification } from "@/api/generated/notificationApi";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Avatar } from "@/shared/ui/Avatar";

import { actorName, notificationAction, notificationTarget } from "./notificationText";
import styles from "./notifications.module.css";
import { useMarkRead } from "./useMarkRead";

export function NotificationRow({ notification }: { notification: Notification }) {
  const online = useOnlineStatus();
  const { mark: markRead, markInBackground, isLoading } = useMarkRead();
  const [failure, setFailure] = useState<string | null>(null);
  const href = notificationTarget(notification);
  const name = actorName(notification);
  const action = notificationAction(notification);
  const unread = !notification.read;

  const mark = async (): Promise<void> => {
    setFailure(null);
    const outcome = await markRead(notification.id);
    if (outcome.ok === false) {
      setFailure(`Couldn't mark as read: ${outcome.reason}.`);
    }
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
            <span className={styles.unavailable}> (can&apos;t be opened here)</span>
          </p>
        ) : (
          <Link
            to={href}
            className={styles.summary}
            onClick={() => {
              if (unread) {
                void markInBackground(notification.id, `${name} ${action}`);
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
