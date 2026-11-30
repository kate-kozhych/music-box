import { useUserPostsListQuery } from "@/api/generated/coreApi";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import { NewPost } from "./NewPost";
import { PostCard } from "./PostCard";
import styles from "./posts.module.css";

function PostsPage({ username, page }: { username: string; page: CursorPageProps }) {
  const { data, error, isLoading, refetch } = useUserPostsListQuery({
    username: encodeURIComponent(username),
    limit: 20,
    ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
  });
  if (isLoading) {
    return <SkeletonList rows={page.isFirst ? 4 : 2} label="Loading posts…" />;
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
      <EmptyState title="No posts yet" description="Posts this listener writes appear here." />
    );
  }
  return (
    <>
      <ul className={styles.list}>
        {data.items.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
      {page.more(data.next_cursor)}
    </>
  );
}

export function UserPostList({ username, isOwner }: { username: string; isOwner: boolean }) {
  return (
    <div className={styles.detail}>
      {isOwner && <NewPost />}
      <CursorPages
        key={username}
        moreLabel="Show more posts"
        renderPage={(page) => <PostsPage username={username} page={page} />}
      />
    </div>
  );
}
