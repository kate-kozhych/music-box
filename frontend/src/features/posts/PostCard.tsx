import { Link } from "react-router";

import type { Post } from "@/api/generated/coreApi";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { LikeButton } from "@/features/interactions/LikeButton";
import { HiddenBanner } from "@/features/reviews/ReviewCard";
import { albumPath, postPath, profilePath } from "@/shared/paths";
import { Avatar } from "@/shared/ui/Avatar";
import { CoverArt } from "@/shared/ui/CoverArt";

import styles from "./posts.module.css";

export function PostCard({
  post,
  full = false,
  headingLevel = 3,
}: {
  post: Post;
  full?: boolean;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className={styles.card}>
      <header className={styles.head}>
        <Avatar
          name={post.author.display_name}
          seed={post.author.user_id}
          url={post.author.avatar_url}
          size="sm"
          decorative
        />
        <div className={styles.byline}>
          <Heading className={styles.author}>
            <Link to={profilePath(post.author.username)}>{post.author.display_name}</Link>
          </Heading>
          <p className={styles.meta}>
            <time dateTime={post.created_at}>{formatShortDate(post.created_at)}</time>
            {post.edited && " · edited"}
          </p>
        </div>
      </header>
      {post.hidden && <HiddenBanner reason={post.hidden_reason} />}
      <p className={styles.body}>{post.body}</p>
      {post.album !== null && (
        <Link to={albumPath(post.album)} className={styles.album}>
          <CoverArt
            mbid={post.album.mbid}
            title={post.album.title}
            artistCredit={post.album.artist_credit}
            coverUrl={post.album.cover_url}
            size={56}
          />
          <span>
            <span className="visually-hidden">About </span>
            <strong>{post.album.title}</strong>
            <br />
            <span className={styles.meta}>{post.album.artist_credit}</span>
          </span>
        </Link>
      )}
      <footer className={styles.footer}>
        <LikeButton
          target="post"
          targetId={post.id}
          liked={post.liked_by_me}
          count={post.like_count}
          label={`${post.author.display_name}'s post`}
        />
        <span className={styles.footerLinks}>
          {full ? (
            <span>
              {post.comment_count} {post.comment_count === 1 ? "comment" : "comments"}
            </span>
          ) : (
            <Link to={postPath(post.id)}>
              {post.comment_count} {post.comment_count === 1 ? "comment" : "comments"}
              <span className="visually-hidden"> on {post.author.display_name}&apos;s post</span>
            </Link>
          )}
        </span>
      </footer>
    </article>
  );
}
