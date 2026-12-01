import { Link, Navigate } from "react-router";

import { useAppSelector } from "@/app/store";
import { NewPost } from "@/features/posts/NewPost";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { ButtonLink } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/States";
import { PageHeader } from "@/shared/ui/PageHeader";

import styles from "./feed.module.css";
import { FeedList } from "./FeedList";

export function HomeFeedPage() {
  useDocumentTitle("Home feed");
  const { user, status } = useAppSelector((state) => state.auth);
  if (user === null && status !== "unavailable") {
    return <Navigate to="/explore" replace />;
  }
  return (
    <div className={styles.stack}>
      <PageHeader
        title="Home feed"
        description="Posts, reviews, ratings and listens from you and the people you follow."
      />
      {user !== null && <NewPost />}
      <section aria-labelledby="feed-title">
        <h2 id="feed-title" className="visually-hidden">
          Activity
        </h2>
        <FeedList
          kind="home"
          empty={
            <EmptyState
              title="Your feed is empty"
              description={
                <>
                  Follow people to see their activity here, or start by searching albums. Meanwhile,
                  see what everyone is listening to in <Link to="/explore">Explore</Link>.
                </>
              }
              action={<ButtonLink to="/search">Search albums</ButtonLink>}
            />
          }
        />
      </section>
    </div>
  );
}
