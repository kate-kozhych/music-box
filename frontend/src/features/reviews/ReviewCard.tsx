import { Link } from "react-router";

import { formatShortDate } from "@/features/catalog/albumFormat";
import { LikeButton } from "@/features/interactions/LikeButton";
import { formatRating } from "@/shared/rating";
import { albumPath, profilePath } from "@/shared/paths";
import { Avatar } from "@/shared/ui/Avatar";
import { CoverArt } from "@/shared/ui/CoverArt";

import styles from "./reviews.module.css";

export type ReviewCardData = {
  id: string;
  author: { user_id: string; username: string; display_name: string; avatar_url: string | null };
  body: string;
  rating: number | null;
  created_at: string;
  edited: boolean;
  hidden: boolean;
  hidden_reason?: string | null;
  truncated: boolean;
  like_count: number;
  comment_count: number;
  liked_by_me?: boolean;
  album?: {
    id: string;
    mbid: string;
    title: string;
    artist_credit: string;
    cover_url: string | null;
  };
};

function plural(count: number, word: string): string {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

export function HiddenBanner({ reason }: { reason?: string | null | undefined }) {
  return (
    <p className={styles.hidden} role="note">
      Hidden by a moderator{reason ? `: ${reason}` : ""}. Only its author and admins can see it.
    </p>
  );
}

export function ReviewCard({
  review,
  full = false,
  showAlbum = true,
  headingLevel = 3,
}: {
  review: ReviewCardData;
  full?: boolean;
  showAlbum?: boolean;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const detail = `/reviews/${encodeURIComponent(review.id)}`;
  return (
    <article className={styles.card}>
      {showAlbum && review.album !== undefined && (
        <Link to={albumPath(review.album)} className={styles.album}>
          <CoverArt
            mbid={review.album.mbid}
            title={review.album.title}
            artistCredit={review.album.artist_credit}
            coverUrl={review.album.cover_url}
            size={56}
          />
          <span className={styles.albumText}>
            <span className={styles.albumTitle}>{review.album.title}</span>
            <span className={styles.albumArtist}>{review.album.artist_credit}</span>
          </span>
        </Link>
      )}
      <header className={styles.head}>
        <Avatar
          name={review.author.display_name}
          seed={review.author.user_id}
          url={review.author.avatar_url}
          size="sm"
          decorative
        />
        <div className={styles.byline}>
          <Heading className={styles.author}>
            <Link to={profilePath(review.author.username)}>{review.author.display_name}</Link>
          </Heading>
          <p className={styles.meta}>
            <span>{review.rating === null ? "No rating" : `${formatRating(review.rating)} ★`}</span>
            {" · "}
            <time dateTime={review.created_at}>{formatShortDate(review.created_at)}</time>
            {review.edited && " · edited"}
          </p>
        </div>
      </header>
      {review.hidden && <HiddenBanner reason={review.hidden_reason} />}
      <p className={styles.body}>
        {review.body}
        {review.truncated && !full && "…"}
      </p>
      <footer className={styles.footer}>
        <span className={styles.counts}>
          <LikeButton
            target="review"
            targetId={review.id}
            liked={review.liked_by_me ?? false}
            count={review.like_count}
            label={`${review.author.display_name}'s review`}
          />
          <span>{plural(review.comment_count, "comment")}</span>
        </span>
        {!full && (
          <Link to={detail} className={styles.more}>
            {review.truncated ? "Read more" : "Open review"}
            <span className="visually-hidden"> by {review.author.display_name}</span>
          </Link>
        )}
      </footer>
    </article>
  );
}
