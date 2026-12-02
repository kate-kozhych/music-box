import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { useReviewsDestroyMutation, useReviewsRetrieveQuery } from "@/api/generated/coreApi";
import { describeProblem, problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useAppSelector } from "@/app/store";
import { CommentsSection } from "@/features/interactions/CommentsSection";
import { ModerationControl } from "@/features/moderation/ModerationControl";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { albumPath } from "@/shared/paths";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { LoadingState, QueryErrorState } from "@/shared/ui/States";

import { ReviewCard } from "./ReviewCard";
import styles from "./reviews.module.css";

function OwnerActions({
  reviewId,
  hidden,
  albumHref,
}: {
  reviewId: string;
  hidden: boolean;
  albumHref: string;
}) {
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const [confirming, setConfirming] = useState(false);
  const [remove, { isLoading, error }] = useReviewsDestroyMutation();
  return (
    <div className={styles.actions}>
      {hidden ? (
        <p className={styles.notice}>
          Hidden reviews can't be edited, but you can delete this one.
        </p>
      ) : (
        <ButtonLink to={`/reviews/${encodeURIComponent(reviewId)}/edit`}>Edit review</ButtonLink>
      )}
      {!confirming ? (
        <Button
          variant="danger"
          onClick={() => {
            setConfirming(true);
          }}
        >
          Delete review
        </Button>
      ) : (
        <div className={styles.confirm} role="group" aria-label="Confirm deletion">
          <p>Delete this review? Its likes and comments go too. Your album rating stays.</p>
          <div className={styles.actions}>
            <Button
              variant="danger"
              busy={isLoading}
              disabled={!online}
              onClick={() => {
                void remove({ reviewId }).then((result) => {
                  if (result.error === undefined) {
                    void navigate(albumHref, { replace: true });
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
              {describeProblem(error).title}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function ReviewDetailPage() {
  const { reviewId = "" } = useParams();
  const user = useAppSelector((state) => state.auth.user);
  const { data, error, isLoading, refetch } = useReviewsRetrieveQuery({
    reviewId: encodeURIComponent(reviewId),
  });
  useDocumentTitle(
    data === undefined ? "Review" : `${data.author.display_name} on ${data.album.title}`,
  );

  if (isLoading) {
    return <LoadingState label="Loading review" />;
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
  const isAuthor = !gone && user !== null && user.id === data.author.user_id;
  return (
    <div className={styles.form}>
      <h1 className="visually-hidden" tabIndex={-1} data-page-heading>
        Review of {data.album.title} by {data.author.display_name}
      </h1>
      {gone && (
        <p className={styles.gone} role="alert">
          This review was removed or hidden. You can still copy anything you typed below.
        </p>
      )}
      <ReviewCard review={data} full headingLevel={2} />
      {isAuthor && (
        <OwnerActions reviewId={data.id} hidden={data.hidden} albumHref={albumPath(data.album)} />
      )}
      {!gone && (
        <ModerationControl
          contentType="reviews"
          contentId={data.id}
          hidden={data.hidden}
          label={`${data.author.display_name}'s review`}
        />
      )}
      <p className={styles.notice}>
        <Link to={`${albumPath(data.album)}/reviews`}>All reviews of {data.album.title}</Link>
      </p>
      <CommentsSection target="review" targetId={data.id} count={data.comment_count} />
    </div>
  );
}
