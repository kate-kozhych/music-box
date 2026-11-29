import type { ReactNode } from "react";

import { useAlbumReviewsListQuery, useUserReviewsListQuery } from "@/api/generated/coreApi";
import type { ReviewPage } from "@/api/generated/coreApi";
import type { ApiError } from "@/api/problem";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import { ReviewCard } from "./ReviewCard";
import styles from "./reviews.module.css";

export const REVIEW_PAGE_SIZE = 20;

type PageQuery = {
  data?: ReviewPage | undefined;
  error?: ApiError;
  isLoading: boolean;
  refetch: () => unknown;
};

function ReviewPageView({
  query,
  page,
  withAlbum,
  empty,
}: {
  query: PageQuery;
  page: CursorPageProps;
  withAlbum: boolean;
  empty: ReactNode;
}) {
  if (query.isLoading) {
    return <SkeletonList rows={page.isFirst ? 4 : 2} label="Loading reviews…" />;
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
  if (page.isFirst && query.data.items.length === 0) {
    return <>{empty}</>;
  }
  return (
    <>
      <ul className={styles.list}>
        {query.data.items.map((review) => (
          <li key={review.id}>
            <ReviewCard review={review} showAlbum={withAlbum} />
          </li>
        ))}
      </ul>
      {page.more(query.data.next_cursor)}
    </>
  );
}

function AlbumReviewPage({
  albumId,
  sort,
  page,
  empty,
}: {
  albumId: string;
  sort: "recent" | "popular";
  page: CursorPageProps;
  empty: ReactNode;
}) {
  const base = { albumId: encodeURIComponent(albumId), sort, limit: REVIEW_PAGE_SIZE };
  const query = useAlbumReviewsListQuery(
    page.cursor === undefined ? base : { ...base, cursor: page.cursor },
  );
  return <ReviewPageView query={query} page={page} withAlbum={false} empty={empty} />;
}

export function AlbumReviewList({
  albumId,
  sort,
  empty,
}: {
  albumId: string;
  sort: "recent" | "popular";
  empty: ReactNode;
}) {
  return (
    <CursorPages
      key={`${albumId}-${sort}`}
      moreLabel="Show more reviews"
      renderPage={(page) => (
        <AlbumReviewPage albumId={albumId} sort={sort} page={page} empty={empty} />
      )}
    />
  );
}

function UserReviewPage({ username, page }: { username: string; page: CursorPageProps }) {
  const base = { username: encodeURIComponent(username), limit: REVIEW_PAGE_SIZE };
  const query = useUserReviewsListQuery(
    page.cursor === undefined ? base : { ...base, cursor: page.cursor },
  );
  return (
    <ReviewPageView
      query={query}
      page={page}
      withAlbum
      empty={
        <EmptyState
          title="No reviews yet"
          description="Reviews this listener writes appear here."
        />
      }
    />
  );
}

export function UserReviewList({ username }: { username: string }) {
  return (
    <CursorPages
      key={username}
      moreLabel="Show more reviews"
      renderPage={(page) => <UserReviewPage username={username} page={page} />}
    />
  );
}
