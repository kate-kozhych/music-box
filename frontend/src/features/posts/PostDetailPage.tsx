import { useState } from "react";
import { useNavigate, useParams } from "react-router";

import { usePostsDestroyMutation, usePostsRetrieveQuery } from "@/api/generated/coreApi";
import { describeProblem, problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useAppSelector } from "@/app/store";
import { CommentsSection } from "@/features/interactions/CommentsSection";
import { ModerationControl } from "@/features/moderation/ModerationControl";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { postPath, profilePath } from "@/shared/paths";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { LoadingState, QueryErrorState } from "@/shared/ui/States";

import { PostCard } from "./PostCard";
import styles from "./posts.module.css";

function OwnerActions({
  postId,
  hidden,
  username,
}: {
  postId: string;
  hidden: boolean;
  username: string;
}) {
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const [confirming, setConfirming] = useState(false);
  const [remove, { isLoading, error }] = usePostsDestroyMutation();
  return (
    <div className={styles.actions}>
      {hidden ? (
        <p className={styles.hint}>
          Hidden posts can&apos;t be edited, but you can delete this one.
        </p>
      ) : (
        <ButtonLink to={`${postPath(postId)}/edit`}>Edit post</ButtonLink>
      )}
      {!confirming ? (
        <Button
          variant="danger"
          onClick={() => {
            setConfirming(true);
          }}
        >
          Delete post
        </Button>
      ) : (
        <div className={styles.confirm} role="group" aria-label="Confirm deletion">
          <p>Delete this post? Its likes and comments go too.</p>
          <div className={styles.actions}>
            <Button
              variant="danger"
              busy={isLoading}
              disabled={!online}
              onClick={() => {
                void remove({ postId: encodeURIComponent(postId) }).then((result) => {
                  if (result.error === undefined) {
                    void navigate(`${profilePath(username)}/posts`, { replace: true });
                  }
                });
              }}
            >
              Delete
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancel
            </Button>
          </div>
          {error !== undefined && (
            <p className={styles.error} role="alert">
              {problemKind(error) === "not_found"
                ? "This post was already removed."
                : describeProblem(error).title}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function PostDetailPage() {
  const { postId = "" } = useParams();
  const user = useAppSelector((state) => state.auth.user);
  const { data, error, isLoading, refetch } = usePostsRetrieveQuery({
    postId: encodeURIComponent(postId),
  });
  useDocumentTitle(data === undefined ? "Post" : `${data.author.display_name}'s post`);

  if (isLoading) {
    return <LoadingState label="Loading post" />;
  }
  const gone = problemKind(error) === "not_found";
  if (gone && data === undefined) {
    return <NotFoundPage />;
  }
  if ((error !== undefined && !gone) || data === undefined) {
    return (
      <QueryErrorState
        heading
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  const isAuthor = !gone && user?.id === data.author.user_id;
  return (
    <div className={styles.detail}>
      <h1 className="visually-hidden" tabIndex={-1} data-page-heading>
        Post by {data.author.display_name}
      </h1>
      {gone && (
        <p className={styles.gone} role="alert">
          This post was removed or hidden. You can still copy anything you typed below.
        </p>
      )}
      <PostCard post={data} full headingLevel={2} />
      {isAuthor && (
        <OwnerActions postId={data.id} hidden={data.hidden} username={data.author.username} />
      )}
      {!gone && (
        <ModerationControl
          contentType="posts"
          contentId={data.id}
          hidden={data.hidden}
          label={`${data.author.display_name}'s post`}
        />
      )}
      <CommentsSection target="post" targetId={data.id} count={data.comment_count} />
    </div>
  );
}
