import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

import { useFeedExploreQuery, useFeedHomeQuery } from "@/api/generated/coreApi";
import type { FeedPage } from "@/api/generated/coreApi";
import type { ApiError } from "@/api/problem";
import { useAppSelector } from "@/app/store";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { QueryErrorState, SkeletonList } from "@/shared/ui/States";

import styles from "./feed.module.css";
import { FeedItemCard } from "./FeedItemCard";

export type FeedType = "post" | "review" | "rating" | "diary";

const PAGE_SIZE = 20;

type PageQuery = {
  data?: FeedPage | undefined;
  error?: ApiError;
  isLoading: boolean;
  refetch: () => unknown;
};

function FeedPageView({
  query,
  page,
  earlierIds,
  onItems,
  empty,
}: {
  query: PageQuery;
  page: CursorPageProps;
  earlierIds: ReadonlySet<string>;
  onItems: (index: number, ids: string[]) => void;
  empty: ReactNode;
}) {
  const ids = query.data?.items.map((item) => item.id).join(",");
  const { index } = page;
  useEffect(() => {
    if (ids !== undefined) {
      onItems(index, ids === "" ? [] : ids.split(","));
    }
  }, [ids, index, onItems]);

  if (query.isLoading) {
    return <SkeletonList rows={page.isFirst ? 4 : 2} label="Loading activity…" />;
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
        {query.data.items
          .filter((item) => !earlierIds.has(item.id))
          .map((item) => (
            <li key={item.id}>
              <FeedItemCard item={item} />
            </li>
          ))}
      </ul>
      {page.more(query.data.next_cursor)}
    </>
  );
}

function HomePage(props: Omit<Parameters<typeof FeedPageView>[0], "query">) {
  const query = useFeedHomeQuery({
    limit: PAGE_SIZE,
    ...(props.page.cursor === undefined ? {} : { cursor: props.page.cursor }),
  });
  return <FeedPageView query={query} {...props} />;
}

function ExplorePage({
  type,
  ...props
}: Omit<Parameters<typeof FeedPageView>[0], "query"> & { type: FeedType | null }) {
  const query = useFeedExploreQuery({
    limit: PAGE_SIZE,
    ...(type === null ? {} : { type }),
    ...(props.page.cursor === undefined ? {} : { cursor: props.page.cursor }),
  });
  return <FeedPageView query={query} {...props} />;
}

function Pages({
  kind,
  type,
  empty,
}: {
  kind: "home" | "explore";
  type: FeedType | null;
  empty: ReactNode;
}) {
  const [pageIds, setPageIds] = useState<Record<number, string[]>>({});
  const onItems = useCallback((index: number, ids: string[]) => {
    setPageIds((current) =>
      current[index]?.join(",") === ids.join(",") ? current : { ...current, [index]: ids },
    );
  }, []);
  const earlierFor = (index: number): ReadonlySet<string> =>
    new Set(
      Object.entries(pageIds)
        .filter(([key]) => Number(key) < index)
        .flatMap(([, ids]) => ids),
    );
  return (
    <CursorPages
      moreLabel="Show older activity"
      renderPage={(page) =>
        kind === "home" ? (
          <HomePage
            page={page}
            earlierIds={earlierFor(page.index)}
            onItems={onItems}
            empty={empty}
          />
        ) : (
          <ExplorePage
            type={type}
            page={page}
            earlierIds={earlierFor(page.index)}
            onItems={onItems}
            empty={empty}
          />
        )
      }
    />
  );
}

export function FeedList({
  kind,
  type = null,
  empty,
}: {
  kind: "home" | "explore";
  type?: FeedType | null;
  empty: ReactNode;
}) {
  const userId = useAppSelector((state) => state.auth.user?.id ?? "guest");
  return <Pages key={`${kind}-${type ?? "all"}-${userId}`} kind={kind} type={type} empty={empty} />;
}
