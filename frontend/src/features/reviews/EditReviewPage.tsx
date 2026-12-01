import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { useReviewsPartialUpdateMutation, useReviewsRetrieveQuery } from "@/api/generated/coreApi";
import { describeProblem, fieldErrors, problemCode, problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useAppSelector } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { albumPath } from "@/shared/paths";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState, QueryErrorState } from "@/shared/ui/States";

import { ReviewForm } from "./ReviewForm";
import styles from "./reviews.module.css";

export function EditReviewPage() {
  const { reviewId = "" } = useParams();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const { data, error, isLoading, refetch } = useReviewsRetrieveQuery({
    reviewId: encodeURIComponent(reviewId),
  });
  const [save, saving] = useReviewsPartialUpdateMutation();
  const [failure, setFailure] = useState<string | undefined>(undefined);
  useDocumentTitle("Edit review");

  if (isLoading) {
    return <LoadingState label="Loading review" />;
  }
  if (problemKind(error) === "not_found") {
    return <NotFoundPage />;
  }
  if (error !== undefined || data === undefined) {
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
  const header = (
    <PageHeader
      eyebrow="Edit review"
      title={data.album.title}
      description={
        <>
          {data.album.artist_credit} · <Link to={albumPath(data.album)}>Back to the album</Link>
        </>
      }
    />
  );
  if (user?.id !== data.author.user_id) {
    return (
      <>
        {header}
        <ErrorState
          title="You don't have permission"
          description="Only the author can edit a review."
        />
      </>
    );
  }
  if (data.hidden) {
    return (
      <>
        {header}
        <EmptyState
          title="This review is hidden"
          description="A moderator hid it, so it can't be edited. You can still delete it."
          action={<Link to={`/reviews/${encodeURIComponent(data.id)}`}>Back to the review</Link>}
        />
      </>
    );
  }
  return (
    <>
      {header}
      <p className={styles.notice}>
        To change your rating, use the rating on the{" "}
        <Link to={albumPath(data.album)}>album page</Link>.
      </p>
      <ReviewForm
        initialBody={data.body}
        submitLabel="Save changes"
        busy={saving.isLoading}
        serverError={failure}
        onSubmit={async ({ body }) => {
          setFailure(undefined);
          const result = await save({
            reviewId: encodeURIComponent(data.id),
            patchedReviewEditRequest: { body },
          });
          if (result.error === undefined) {
            await navigate(`/reviews/${encodeURIComponent(data.id)}`, { replace: true });
            return;
          }
          if (problemCode(result.error) === "content_hidden") {
            setFailure("A moderator hid this review, so it can't be edited.");
            void refetch();
            return;
          }
          setFailure(fieldErrors(result.error).body ?? describeProblem(result.error).title);
        }}
      />
    </>
  );
}
