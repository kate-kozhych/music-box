import { Link } from "react-router";

import type { FeedItem } from "@/api/generated/coreApi";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { LikeButton } from "@/features/interactions/LikeButton";
import { albumPath, diaryEntryPath, postPath, profilePath, reviewPath } from "@/shared/paths";
import { formatRating } from "@/shared/rating";
import { Avatar } from "@/shared/ui/Avatar";
import { CoverArt } from "@/shared/ui/CoverArt";

import styles from "./feed.module.css";

const ACTIONS: Record<string, string> = {
  POST: "posted",
  REVIEW: "reviewed",
  RATING: "rated",
  DIARY: "listened to",
};

function targetPath(item: FeedItem): string {
  switch (item.verb) {
    case "POST":
      return postPath(item.object.id);
    case "REVIEW":
      return reviewPath(item.object.id);
    case "DIARY":
      return diaryEntryPath(item.object.id);
    default:
      return item.album === null ? profilePath(item.actor.username) : albumPath(item.album);
  }
}

export function FeedItemCard({ item }: { item: FeedItem }) {
  const action = ACTIONS[item.verb] ?? "shared";
  const interactive = item.verb === "POST" || item.verb === "REVIEW";
  const target = item.verb === "POST" ? "post" : "review";
  const href = targetPath(item);
  return (
    <article className={styles.card}>
      <header className={styles.head}>
        <Avatar
          name={item.actor.display_name}
          seed={item.actor.user_id}
          url={item.actor.avatar_url}
          size="sm"
          decorative
        />
        <p className={styles.line}>
          <Link to={profilePath(item.actor.username)} className={styles.actor}>
            {item.actor.display_name}
          </Link>{" "}
          {action}
          {item.album !== null && item.verb !== "POST" && (
            <>
              {" "}
              <Link to={albumPath(item.album)} className={styles.albumLink}>
                {item.album.title}
              </Link>
            </>
          )}
          <span className={styles.time}>
            {" · "}
            <time dateTime={item.created_at}>{formatShortDate(item.created_at)}</time>
            {item.object.edited && " · edited"}
          </span>
        </p>
      </header>
      <div className={styles.content}>
        {item.album !== null && (
          <Link
            to={albumPath(item.album)}
            className={styles.cover}
            tabIndex={-1}
            aria-hidden="true"
          >
            <CoverArt
              mbid={item.album.mbid}
              title={item.album.title}
              artistCredit={item.album.artist_credit}
              coverUrl={item.album.cover_url}
              size={72}
            />
          </Link>
        )}
        <div className={styles.text}>
          {item.album !== null && (
            <p className={styles.album}>
              {item.verb === "POST" && <Link to={albumPath(item.album)}>{item.album.title}</Link>}
              {item.verb === "POST" && " · "}
              {item.album.artist_credit}
            </p>
          )}
          {item.rating !== null && (
            <p className={styles.rating}>
              {formatRating(item.rating)} <span aria-hidden="true">★</span>
              <span className="visually-hidden"> out of 5</span>
            </p>
          )}
          {item.object.excerpt !== "" && <p className={styles.excerpt}>{item.object.excerpt}</p>}
        </div>
      </div>
      <footer className={styles.footer}>
        {interactive ? (
          <LikeButton
            target={target}
            targetId={item.object.id}
            liked={item.liked_by_me}
            count={item.like_count}
            label={`${item.actor.display_name}'s ${target}`}
          />
        ) : (
          <span />
        )}
        <Link to={href} className={styles.open}>
          {interactive
            ? `${item.comment_count} ${item.comment_count === 1 ? "comment" : "comments"}`
            : item.verb === "DIARY"
              ? "Open entry"
              : "Open album"}
          <span className="visually-hidden">
            {" "}
            — {item.actor.display_name} {action}
            {item.album === null ? "" : ` ${item.album.title}`}
          </span>
        </Link>
      </footer>
    </article>
  );
}
