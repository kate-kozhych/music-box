import { Link, useParams, useSearchParams } from "react-router";

import { useAlbumsRetrieveQuery } from "@/api/generated/coreApi";
import { problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { albumArgs, albumPath } from "@/shared/paths";
import { ButtonLink } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, LoadingState, QueryErrorState } from "@/shared/ui/States";

import { AlbumReviewList } from "./ReviewLists";
import styles from "./reviews.module.css";

const SORTS = [
  { id: "recent", label: "Newest" },
  { id: "popular", label: "Most liked" },
] as const;

export function AlbumReviewsPage() {
  const { albumId = "" } = useParams();
  const [params] = useSearchParams();
  const sort = params.get("sort") === "popular" ? "popular" : "recent";
  const album = useAlbumsRetrieveQuery(albumArgs(albumId));
  useDocumentTitle(album.data === undefined ? "Reviews" : `Reviews of ${album.data.title}`);

  if (album.isLoading) {
    return <LoadingState label="Loading reviews" />;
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
  return (
    <>
      <PageHeader
        eyebrow="Reviews"
        title={data.title}
        description={
          <>
            {data.artist_credit} · <Link to={albumPath(data)}>Back to the album</Link>
          </>
        }
        actions={
          <ButtonLink to={`${albumPath(data)}/write`} variant="primary">
            {data.viewer.review_id === null ? "Write a review" : "Your review"}
          </ButtonLink>
        }
      />
      <nav className={styles.sort} aria-label="Sort reviews">
        {SORTS.map((option) => (
          <Link
            key={option.id}
            to={option.id === "recent" ? "?" : `?sort=${option.id}`}
            className={styles.sortLink}
            aria-current={sort === option.id ? "page" : undefined}
          >
            {option.label}
          </Link>
        ))}
      </nav>
      <h2 className="visually-hidden">
        {sort === "popular" ? "Most liked reviews" : "Newest reviews"}
      </h2>
      <AlbumReviewList
        albumId={data.id}
        sort={sort}
        empty={
          <EmptyState
            title="No reviews yet"
            description="Be the first to say what you think of it."
            action={
              <ButtonLink to={`${albumPath(data)}/write`} variant="primary">
                Write the first review
              </ButtonLink>
            }
          />
        }
      />
    </>
  );
}
