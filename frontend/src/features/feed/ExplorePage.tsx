import { Link, useSearchParams } from "react-router";

import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { EmptyState } from "@/shared/ui/States";
import { PageHeader } from "@/shared/ui/PageHeader";

import styles from "./feed.module.css";
import { FeedList } from "./FeedList";
import type { FeedType } from "./FeedList";

const FILTERS: { id: FeedType | null; label: string }[] = [
  { id: null, label: "Everything" },
  { id: "post", label: "Posts" },
  { id: "review", label: "Reviews" },
  { id: "rating", label: "Ratings" },
  { id: "diary", label: "Listens" },
];

function parseType(value: string | null): FeedType | null {
  return FILTERS.find((filter) => filter.id === value)?.id ?? null;
}

export function ExplorePage() {
  const [params] = useSearchParams();
  const type = parseType(params.get("type"));
  useDocumentTitle("Explore");
  return (
    <div className={styles.stack}>
      <PageHeader title="Explore" description="Recent public activity from everyone on musicbox." />
      <nav className={styles.filters} aria-label="Filter activity">
        {FILTERS.map((filter) => (
          <Link
            key={filter.label}
            to={filter.id === null ? "?" : `?type=${filter.id}`}
            className={styles.filter}
            aria-current={filter.id === type ? "page" : undefined}
          >
            {filter.label}
          </Link>
        ))}
      </nav>
      <section aria-labelledby="explore-title">
        <h2 id="explore-title" className="visually-hidden">
          {FILTERS.find((filter) => filter.id === type)?.label ?? "Everything"}
        </h2>
        <FeedList
          kind="explore"
          type={type}
          empty={
            <EmptyState
              title="Nothing here yet"
              description="Public posts, reviews, ratings and listens will show up here."
            />
          }
        />
      </section>
    </div>
  );
}
