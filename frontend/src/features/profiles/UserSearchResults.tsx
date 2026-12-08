import { Link } from "react-router";

import { useUsersSearchQuery } from "@/api/generated/coreApi";
import type { UserSearchItem, UserSearchPage } from "@/api/generated/coreApi";
import { QUERY_PARAM, SEARCH_TYPE_PARAM, profilePath } from "@/shared/paths";
import { Avatar } from "@/shared/ui/Avatar";
import { ButtonLink } from "@/shared/ui/Button";
import { Pagination } from "@/shared/ui/Pagination";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import styles from "./profile.module.css";

export const USER_SEARCH_PAGE_SIZE = 20;

function UserRow({ user }: { user: UserSearchItem }) {
  return (
    <li className={styles.followRow}>
      <Avatar
        name={user.display_name}
        seed={user.user_id}
        url={user.avatar_url}
        size="sm"
        decorative
      />
      <div className={styles.followText}>
        <Link to={profilePath(user.username)} className={styles.followName}>
          {user.display_name}
        </Link>
        <span className={styles.followHandle}>@{user.username}</span>
      </div>
      {user.status === "blocked" && <span className={styles.statusBadge}>Blocked</span>}
    </li>
  );
}

export function UserSearchResults({ query, page }: { query: string; page: number }) {
  const { currentData, error, isFetching, refetch } = useUsersSearchQuery({
    q: query,
    page,
    size: USER_SEARCH_PAGE_SIZE,
  });
  const data: UserSearchPage | undefined = currentData;

  if (error !== undefined) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (data === undefined) {
    return <SkeletonList rows={5} />;
  }
  const pageCount = Math.ceil(data.total / USER_SEARCH_PAGE_SIZE);
  return (
    <>
      {data.items.length === 0 ? (
        page > 1 && data.total > 0 ? (
          <EmptyState
            title="No results on this page"
            description="This page is past the last result."
            action={
              <ButtonLink
                to={`?${SEARCH_TYPE_PARAM}=users&${QUERY_PARAM}=${encodeURIComponent(query)}`}
              >
                First page
              </ButtonLink>
            }
          />
        ) : (
          <EmptyState
            title="No people found"
            description="Search by the start of a username or a display name."
          />
        )
      ) : (
        <div aria-busy={isFetching}>
          <p className={styles.searchCount} role="status">
            {data.total === 1 ? "1 person" : `${data.total} people`} for “{query}”
          </p>
          <ul className={styles.followList} aria-label={`People matching ${query}`}>
            {data.items.map((user) => (
              <UserRow key={user.user_id} user={user} />
            ))}
          </ul>
        </div>
      )}
      <Pagination page={page} pageCount={pageCount} label="People result pages" />
    </>
  );
}
