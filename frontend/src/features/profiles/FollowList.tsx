import { useState } from "react";
import { Link } from "react-router";

import {
  useUsersFollowersRetrieveQuery,
  useUsersFollowingRetrieveQuery,
} from "@/api/generated/coreApi";
import type { FollowEntry } from "@/api/generated/coreApi";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/Button";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import { FollowButton } from "./FollowButton";
import styles from "./profile.module.css";

export type FollowDirection = "followers" | "following";

const PAGE_SIZE = 20;

function FollowRow({ entry }: { entry: FollowEntry }) {
  const { user } = entry;
  return (
    <li className={styles.followRow}>
      <Avatar
        name={user.display_name}
        seed={user.user_id}
        url={user.avatar_url}
        size="sm"
        decorative
      />
      <div className={styles.followText}>
        <Link to={`/u/${encodeURIComponent(user.username)}`} className={styles.followName}>
          {user.display_name}
        </Link>
        <span className={styles.followHandle}>@{user.username}</span>
      </div>
      <FollowButton
        username={user.username}
        displayName={user.display_name}
        follows={entry.viewer_follows}
      />
    </li>
  );
}

function FollowPage({
  username,
  direction,
  cursor,
  isLast,
  onMore,
}: {
  username: string;
  direction: FollowDirection;
  cursor: string | undefined;
  isLast: boolean;
  onMore: (cursor: string) => void;
}) {
  const base = { username: encodeURIComponent(username), limit: PAGE_SIZE };
  const args = cursor === undefined ? base : { ...base, cursor };
  const followers = useUsersFollowersRetrieveQuery(args, { skip: direction !== "followers" });
  const following = useUsersFollowingRetrieveQuery(args, { skip: direction !== "following" });
  const query = direction === "followers" ? followers : following;

  if (query.isLoading) {
    return <SkeletonList rows={cursor === undefined ? 5 : 2} />;
  }
  if (query.error !== undefined || query.data === undefined) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }
  const { items, next_cursor: nextCursor } = query.data;
  if (cursor === undefined && items.length === 0) {
    return (
      <EmptyState
        title={direction === "followers" ? "No followers yet" : "Not following anyone yet"}
        description={
          direction === "followers"
            ? "When people follow this journal they will show up here."
            : "People this listener follows will show up here."
        }
      />
    );
  }
  return (
    <>
      <ul className={styles.followList}>
        {items.map((entry) => (
          <FollowRow key={entry.user.user_id} entry={entry} />
        ))}
      </ul>
      {isLast && nextCursor !== null && (
        <div className={styles.more}>
          <Button
            variant="secondary"
            onClick={() => {
              onMore(nextCursor);
            }}
          >
            Show more
          </Button>
        </div>
      )}
    </>
  );
}

export function FollowList({
  username,
  direction,
}: {
  username: string;
  direction: FollowDirection;
}) {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  return (
    <section aria-labelledby="follow-list-title">
      <h2 id="follow-list-title" className="visually-hidden">
        {direction === "followers" ? "Followers" : "Following"}
      </h2>
      {cursors.map((cursor, index) => (
        <FollowPage
          key={cursor ?? "first"}
          username={username}
          direction={direction}
          cursor={cursor}
          isLast={index === cursors.length - 1}
          onMore={(next) => {
            setCursors((current) => [...current, next]);
          }}
        />
      ))}
    </section>
  );
}
