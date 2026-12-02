import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router";

import { useUsersRetrieveQuery } from "@/api/generated/coreApi";
import type { PublicProfile } from "@/api/generated/coreApi";
import { problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { Avatar } from "@/shared/ui/Avatar";
import { ButtonLink } from "@/shared/ui/Button";
import { EmptyState, LoadingState, QueryErrorState } from "@/shared/ui/States";

import { FollowButton } from "./FollowButton";
import { DiaryList } from "@/features/diary/DiaryList";
import { UserPostList } from "@/features/posts/UserPostList";
import { UserRatingList } from "@/features/ratings/UserRatingList";
import { UserReviewList } from "@/features/reviews/ReviewLists";

import { FollowList } from "./FollowList";
import styles from "./profile.module.css";

const TABS = [
  { id: "reviews", label: "Reviews", count: "reviews", built: true },
  { id: "diary", label: "Diary", count: "diary_entries", built: true },
  { id: "ratings", label: "Ratings", count: "ratings", built: true },
  { id: "posts", label: "Posts", count: "posts", built: true },
  { id: "followers", label: "Followers", count: "followers", built: true },
  { id: "following", label: "Following", count: "following", built: true },
] as const;

type TabId = (typeof TABS)[number]["id"];

const joinedFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const countFormat = new Intl.NumberFormat();

function isTab(value: string | undefined): value is TabId {
  return TABS.some((tab) => tab.id === value);
}

function ProfileHeader({ profile }: { profile: PublicProfile }) {
  const blocked = profile.status !== undefined && profile.status.toLowerCase() === "blocked";
  return (
    <header className={styles.header}>
      <Avatar
        name={profile.display_name}
        seed={profile.user_id}
        url={profile.avatar_url}
        size="lg"
      />
      <div className={styles.identity}>
        <h1 className={styles.name} tabIndex={-1} data-page-heading>
          {profile.display_name}
        </h1>
        <p className={styles.handle}>
          @{profile.username}
          {blocked && <span className={styles.badge}>Blocked</span>}
        </p>
        {profile.bio !== "" && <p className={styles.bio}>{profile.bio}</p>}
        <p className={styles.joined}>Joined {joinedFormat.format(new Date(profile.joined_at))}</p>
      </div>
      <div className={styles.actions}>
        {profile.viewer.is_self ? (
          <ButtonLink to="/settings" variant="secondary">
            Edit profile
          </ButtonLink>
        ) : (
          <FollowButton
            username={profile.username}
            displayName={profile.display_name}
            follows={profile.viewer.follows}
          />
        )}
      </div>
    </header>
  );
}

function ProfileTabs({ profile, active }: { profile: PublicProfile; active: TabId }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const scroller = scrollerRef.current;
    const tab = activeRef.current;
    if (scroller === null || tab === null) {
      return;
    }
    const start = tab.offsetLeft - scroller.offsetLeft;
    const end = start + tab.offsetWidth;
    if (start < scroller.scrollLeft || end > scroller.scrollLeft + scroller.clientWidth) {
      scroller.scrollLeft = Math.max(0, start - 24);
    }
  }, [active]);
  return (
    <nav className={styles.tabs} aria-label="Profile sections">
      <div className={styles.tabScroller} ref={scrollerRef}>
        <ul className={styles.tabList}>
          {TABS.map((tab) => (
            <li key={tab.id}>
              <Link
                ref={tab.id === active ? activeRef : undefined}
                to={`/u/${encodeURIComponent(profile.username)}/${tab.id}`}
                className={
                  tab.id === active ? `${styles.tab} ${styles.activeTab}` : `${styles.tab}`
                }
                aria-current={tab.id === active ? "page" : undefined}
              >
                <span className={styles.tabCount}>
                  {countFormat.format(profile.counts[tab.count])}
                </span>
                <span>{tab.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function UnbuiltTab({ label }: { label: string }) {
  return (
    <EmptyState
      title={`${label} isn't built yet`}
      description="This section arrives in a later release. The count above is live."
    />
  );
}

export function ProfilePage() {
  const { username = "", tab } = useParams();
  const active: TabId | null = tab === undefined ? "reviews" : isTab(tab) ? tab : null;
  const { data, error, isLoading, refetch } = useUsersRetrieveQuery(
    { username: encodeURIComponent(username) },
    { skip: active === null },
  );
  useDocumentTitle(
    data === undefined ? `@${username}` : `${data.display_name} (@${data.username})`,
  );

  if (active === null || problemKind(error) === "not_found") {
    return <NotFoundPage />;
  }
  if (isLoading) {
    return <LoadingState label="Loading profile" />;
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
  const current = TABS.find((item) => item.id === active) ?? TABS[0];
  return (
    <>
      <ProfileHeader profile={data} />
      <ProfileTabs profile={data} active={active} />
      <div className={styles.panel}>
        {active !== "followers" && active !== "following" && (
          <h2 className="visually-hidden">{current.label}</h2>
        )}
        {active === "followers" || active === "following" ? (
          <FollowList
            key={`${data.username}-${active}`}
            username={data.username}
            direction={active}
          />
        ) : active === "reviews" ? (
          <UserReviewList username={data.username} />
        ) : active === "diary" ? (
          <DiaryList username={data.username} isOwner={data.viewer.is_self} />
        ) : active === "ratings" ? (
          <UserRatingList username={data.username} />
        ) : active === "posts" ? (
          <UserPostList username={data.username} isOwner={data.viewer.is_self} />
        ) : (
          <UnbuiltTab label={current.label} />
        )}
      </div>
    </>
  );
}
