import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { useAlbumReviewsCreateMutation, useAlbumsRetrieveQuery } from "@/api/generated/coreApi";
import { describeProblem, fieldErrors, problemCode, problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { albumArgs, albumPath } from "@/shared/paths";
import { formatRating } from "@/shared/rating";
import { PageHeader } from "@/shared/ui/PageHeader";
import { StarRating } from "@/shared/ui/StarRating";
import { EmptyState, LoadingState, QueryErrorState } from "@/shared/ui/States";

import { ReviewForm } from "./ReviewForm";
import styles from "./reviews.module.css";

function reviewPath(id: string): string {
  return `/reviews/${encodeURIComponent(id)}`;
}

export function WriteReviewPage() {
  const { albumId = "" } = useParams();
  const navigate = useNavigate();
  const album = useAlbumsRetrieveQuery(albumArgs(albumId));
  const [create, { isLoading }] = useAlbumReviewsCreateMutation();
  const [rating, setRating] = useState<number | null>(null);
  const [failure, setFailure] = useState<string | undefined>(undefined);
  const [existing, setExisting] = useState(false);
  useDocumentTitle(album.data === undefined ? "Write a review" : `Review ${album.data.title}`);

  if (album.isLoading) {
    return <LoadingState label="Loading album" />;
  }
  if (problemKind(album.error) === "not_found") {
    return <NotFoundPage />;
  }
  if (album.error !== undefined || album.data === undefined) {
    return (
      <QueryErrorState
        heading
        error={album.error}
        onRetry={() => {
          void album.refetch();
        }}
      />
    );
  }
  const data = album.data;
  const current = data.viewer.rating;
  const header = (
    <PageHeader
      eyebrow="Write a review"
      title={data.title}
      description={
        <>
          {data.artist_credit} · <Link to={albumPath(data)}>Back to the album</Link>
        </>
      }
    />
  );

  if (data.viewer.review_id !== null || existing) {
    return (
      <>
        {header}
        <EmptyState
          title="You already reviewed this album"
          description="Each album gets one review per listener. You can edit the one you wrote."
          action={
            data.viewer.review_id === null ? undefined : (
              <Link to={reviewPath(data.viewer.review_id)}>Open your review</Link>
            )
          }
        />
      </>
    );
  }

  return (
    <>
      {header}
      <ReviewForm
        submitLabel="Publish review"
        busy={isLoading}
        serverError={failure}
        extra={
          <div>
            <StarRating
              label="Rating"
              value={rating}
              onChange={setRating}
              clearLabel={current === null ? "No rating" : "Keep my rating"}
            />
            <p className={styles.notice}>
              {current === null
                ? "Optional. A rating here becomes your album rating."
                : `Your album rating is ${formatRating(current)}. Pick a new value to change it, or keep it.`}
            </p>
          </div>
        }
        onSubmit={async ({ body }) => {
          setFailure(undefined);
          const result = await create({
            ...albumArgs(data.id),
            reviewCreateRequest: { body, rating },
          });
          if (result.error === undefined) {
            await navigate(reviewPath(result.data.id), { replace: true });
            return;
          }
          if (problemCode(result.error) === "review_exists") {
            setExisting(true);
            void album.refetch();
            return;
          }
          setFailure(fieldErrors(result.error).body ?? describeProblem(result.error).title);
        }}
      />
    </>
  );
}
