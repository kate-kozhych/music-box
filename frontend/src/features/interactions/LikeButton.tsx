import { Link, useLocation } from "react-router";

import { loginPath } from "@/app/routing/returnTo";
import { useAppSelector } from "@/app/store";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";

import styles from "./interactions.module.css";
import { useLike } from "./useLike";
import type { LikeTarget } from "./useLike";

function countLabel(count: number): string {
  return `${count} ${count === 1 ? "like" : "likes"}`;
}

function SignedInLike({
  target,
  targetId,
  liked: serverLiked,
  count: serverCount,
  label,
}: {
  target: LikeTarget;
  targetId: string;
  liked: boolean;
  count: number;
  label: string;
}) {
  const online = useOnlineStatus();
  const { liked, count, toggle, message, gone } = useLike(
    target,
    targetId,
    serverLiked,
    serverCount,
  );
  return (
    <span className={styles.like}>
      <button
        type="button"
        className={liked ? `${styles.likeButton} ${styles.liked}` : styles.likeButton}
        aria-pressed={liked}
        disabled={!online || gone}
        onClick={toggle}
      >
        <span aria-hidden="true">{liked ? "♥" : "♡"}</span>
        <span className="visually-hidden">Like {label}, </span>
        <span>{countLabel(count)}</span>
      </button>
      <span className={gone ? styles.likeError : "visually-hidden"} role="status">
        {message}
      </span>
    </span>
  );
}

export function LikeButton({
  target,
  targetId,
  liked,
  count,
  label,
}: {
  target: LikeTarget;
  targetId: string;
  liked: boolean;
  count: number;
  label: string;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const location = useLocation();
  if (user === null) {
    return (
      <Link to={loginPath(location)} className={styles.likeButton}>
        <span aria-hidden="true">♡</span> {countLabel(count)}
        <span className="visually-hidden"> — log in to like {label}</span>
      </Link>
    );
  }
  return (
    <SignedInLike
      key={`${user.id}-${targetId}`}
      target={target}
      targetId={targetId}
      liked={liked}
      count={count}
      label={label}
    />
  );
}
