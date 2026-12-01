import { useState } from "react";

import {
  useListNotificationsApiV1NotificationsGetQuery,
  useMarkAllReadApiV1NotificationsReadAllPostMutation,
} from "@/api/generated/notificationApi";
import { describeProblem } from "@/api/problem";
import { getSessionEpoch } from "@/api/tokenStore";
import { useAppDispatch, useAppSelector } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import { markReadFeedbackDismissed } from "./markReadFeedback";
import { NotificationRow } from "./NotificationRow";
import { unreadLabel } from "./notificationText";
import styles from "./notifications.module.css";
import { useUnreadCount } from "./useUnreadCount";

function NotificationsPageOfItems({ page }: { page: CursorPageProps }) {
  const { data, error, isLoading, refetch } = useListNotificationsApiV1NotificationsGetQuery(
    page.cursor === undefined ? {} : { cursor: page.cursor },
  );
  if (isLoading) {
    return <SkeletonList rows={page.isFirst ? 5 : 2} label="Loading notifications…" />;
  }
  if (error !== undefined || !data) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (page.isFirst && data.items.length === 0) {
    return (
      <EmptyState
        title="No notifications yet"
        description="Follows, likes and comments on your posts and reviews will show up here."
      />
    );
  }
  return (
    <>
      <ul className={styles.list}>
        {data.items.map((notification) => (
          <NotificationRow key={notification.id} notification={notification} />
        ))}
      </ul>
      {page.more(data.next_cursor ?? null)}
    </>
  );
}

function MarkAllRead({ unread }: { unread: number | null }) {
  const online = useOnlineStatus();
  const dispatch = useAppDispatch();
  const [markAll, { isLoading }] = useMarkAllReadApiV1NotificationsReadAllPostMutation();
  const [outcome, setOutcome] = useState<{ tone: "done" | "error"; text: string } | null>(null);
  return (
    <div className={styles.markAll}>
      <Button
        variant="secondary"
        busy={isLoading}
        disabled={!online || unread === 0}
        onClick={() => {
          setOutcome(null);
          const epoch = getSessionEpoch();
          void markAll().then((result) => {
            if (epoch !== getSessionEpoch()) {
              return;
            }
            if (result.error === undefined) {
              dispatch(markReadFeedbackDismissed());
            }
            setOutcome(
              result.error === undefined
                ? { tone: "done", text: "Marked everything up to now as read." }
                : {
                    tone: "error",
                    text: `Couldn't mark all as read: ${describeProblem(result.error).title}.`,
                  },
            );
          });
        }}
      >
        {isLoading ? "Marking…" : "Mark all as read"}
      </Button>
      {outcome !== null && (
        <p
          className={outcome.tone === "error" ? styles.error : styles.done}
          role={outcome.tone === "error" ? "alert" : "status"}
        >
          {outcome.text}
        </p>
      )}
    </div>
  );
}

export function NotificationsPage() {
  useDocumentTitle("Notifications");
  const userId = useAppSelector((state) => state.auth.user?.id ?? "guest");
  const unread = useUnreadCount();
  return (
    <div className={styles.page}>
      <PageHeader
        title="Notifications"
        description={
          unread === null
            ? "Follows, likes and comments."
            : unread === 0
              ? "You're all caught up."
              : `You have ${unreadLabel(unread)}.`
        }
        actions={<MarkAllRead key={userId} unread={unread} />}
      />
      <section aria-labelledby="notifications-list-title">
        <h2 id="notifications-list-title" className="visually-hidden">
          All notifications
        </h2>
        <CursorPages
          key={userId}
          moreLabel="Show older notifications"
          renderPage={(page) => <NotificationsPageOfItems page={page} />}
        />
      </section>
    </div>
  );
}
