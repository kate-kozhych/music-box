import { Link } from "react-router";

import { useUsersRatingsRetrieveQuery } from "@/api/generated/coreApi";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { albumPath } from "@/shared/paths";
import { formatRating } from "@/shared/rating";
import { CoverArt } from "@/shared/ui/CoverArt";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import styles from "./ratings.module.css";

function RatingsPage({ username, page }: { username: string; page: CursorPageProps }) {
  const { data, error, isLoading, refetch } = useUsersRatingsRetrieveQuery({
    username: encodeURIComponent(username),
    limit: 20,
    ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
  });
  if (isLoading) {
    return <SkeletonList rows={page.isFirst ? 5 : 2} label="Loading ratings…" />;
  }
  if (error !== undefined || data === undefined) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (page.isFirst && data.items.length === 0) {
    return (
      <EmptyState title="No ratings yet" description="Albums this listener rates appear here." />
    );
  }
  return (
    <>
      <ul className={styles.list}>
        {data.items.map((item) => (
          <li key={item.album.id} className={styles.item}>
            <CoverArt
              mbid={item.album.mbid}
              title={item.album.title}
              artistCredit={item.album.artist_credit}
              coverUrl={item.album.cover_url}
              size={56}
            />
            <div className={styles.itemText}>
              <Link to={albumPath(item.album)} className={styles.itemTitle}>
                {item.album.title}
              </Link>
              <span className={styles.itemMeta}>
                {item.album.artist_credit} · rated{" "}
                <time dateTime={item.updated_at}>{formatShortDate(item.updated_at)}</time>
              </span>
            </div>
            <span className={styles.value}>
              {formatRating(item.value)} <span aria-hidden="true">★</span>
              <span className="visually-hidden"> out of 5</span>
            </span>
          </li>
        ))}
      </ul>
      {page.more(data.next_cursor)}
    </>
  );
}

export function UserRatingList({ username }: { username: string }) {
  return (
    <CursorPages
      key={username}
      moreLabel="Show more ratings"
      renderPage={(page) => <RatingsPage username={username} page={page} />}
    />
  );
}
