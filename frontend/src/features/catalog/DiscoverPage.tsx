import { useEffect } from "react";
import { useSearchParams } from "react-router";

import { useDiscoverAlbumsListQuery } from "@/api/generated/coreApi";
import type { DiscoverAlbumPage } from "@/api/generated/coreApi";
import { useAppSelector } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { AlbumCard, AlbumGrid } from "@/shared/ui/AlbumCard";
import { ButtonLink } from "@/shared/ui/Button";
import { EmptyState, QueryErrorState, SkeletonGrid } from "@/shared/ui/States";
import { Wordmark } from "@/shared/ui/Wordmark";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Pagination } from "@/shared/ui/Pagination";
import { PAGE_PARAM, SORT_PARAM, parsePage } from "@/shared/paths";
import { TabLinks } from "@/shared/ui/TabLinks";

import { CatalogAttribution } from "./CatalogAttribution";

import styles from "./discover.module.css";

const PAGE_SIZE = 24;

type DiscoverSort = "popular" | "top_rated";

const SORT_TABS: readonly { id: DiscoverSort; label: string; to: string }[] = [
  { id: "popular", label: "Popular", to: "/" },
  { id: "top_rated", label: "Top rated", to: `/?${SORT_PARAM}=top_rated` },
];

function parseSort(value: string | null): DiscoverSort {
  return value === "top_rated" ? "top_rated" : "popular";
}

function firstPageHref(sort: DiscoverSort): string {
  return sort === "top_rated" ? `/?${SORT_PARAM}=top_rated` : "/";
}

function Hero() {
  const user = useAppSelector((state) => state.auth.user);
  if (user !== null) {
    return (
      <section className={styles.hero} aria-labelledby="discover-title">
        <p className={styles.eyebrow}>Discover</p>
        <h1 id="discover-title" className={styles.title} tabIndex={-1} data-page-heading>
          Welcome back, {user.display_name}
        </h1>
        <p className={styles.lede}>Find your next record and keep your listening journal going.</p>
        <div className={styles.actions}>
          <ButtonLink to="/feed" variant="primary">
            Open your feed
          </ButtonLink>
          <ButtonLink to="/diary">Your diary</ButtonLink>
        </div>
      </section>
    );
  }
  return (
    <section className={styles.hero} aria-labelledby="discover-title">
      <h1 id="discover-title" className={styles.brandTitle} tabIndex={-1} data-page-heading>
        <Wordmark size="lg" />
      </h1>
      <p className={styles.lede}>
        A personal music journal. Rate albums, write reviews, keep a listening diary and follow
        people whose taste you trust.
      </p>
      <div className={styles.actions}>
        <ButtonLink to="/register" variant="primary">
          Start your journal
        </ButtonLink>
        <ButtonLink to="/login">Log in</ButtonLink>
      </div>
    </section>
  );
}

type DiscoverQuery = ReturnType<typeof useDiscoverAlbumsListQuery>;

function hasCommunityRatings(data: DiscoverAlbumPage | undefined): boolean {
  return data?.items.some((album) => album.rating_count > 0) ?? false;
}

function SectionHeading({
  data,
  sort,
}: {
  data: DiscoverAlbumPage | undefined;
  sort: DiscoverSort;
}) {
  const ranked = hasCommunityRatings(data);
  if (sort === "top_rated") {
    return (
      <div className={styles.sectionHeader}>
        <h2 id="popular-title" className={styles.sectionTitle}>
          Top rated on musicbox
        </h2>
        <p className={styles.sectionHint}>
          Ranked by average rating, then by number of ratings. It is a simple average, so an album
          with one high rating can rank above albums with many ratings.
        </p>
      </div>
    );
  }
  if (data === undefined) {
    return (
      <div className={styles.sectionHeader}>
        <h2 id="popular-title" className={styles.sectionTitle}>
          Albums
        </h2>
      </div>
    );
  }
  return (
    <div className={styles.sectionHeader}>
      <h2 id="popular-title" className={styles.sectionTitle}>
        {ranked ? "Popular on musicbox" : "From the catalog"}
      </h2>
      <p className={styles.sectionHint}>
        {ranked
          ? "Ranked by how many listeners rated them."
          : "Nobody has rated these albums yet, so the newest releases come first."}
      </p>
    </div>
  );
}

function DiscoverAlbums({
  query,
  page,
  sort,
}: {
  query: DiscoverQuery;
  page: number;
  sort: DiscoverSort;
}) {
  const { error, isFetching, refetch } = query;
  const data: DiscoverAlbumPage | undefined = query.currentData;

  if (data === undefined && error === undefined) {
    return <SkeletonGrid items={12} label="Loading albums…" />;
  }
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
  if (data === undefined || data.items.length === 0) {
    if (sort === "top_rated" && page === 1) {
      return (
        <EmptyState
          title="No rated albums yet"
          description="Albums appear here once listeners rate them."
        />
      );
    }
    return page > 1 ? (
      <EmptyState
        title="No albums on this page"
        description="This page is past the end of the catalog."
      />
    ) : (
      <EmptyState
        title="No albums in the catalog yet"
        description="Once albums are imported they will appear here."
      />
    );
  }
  return (
    <div aria-busy={isFetching}>
      <AlbumGrid
        label={
          sort === "top_rated"
            ? "Top rated albums"
            : hasCommunityRatings(data)
              ? "Popular albums"
              : "Catalog albums"
        }
      >
        {data.items.map((album) => (
          <li key={album.id}>
            <AlbumCard album={album} />
          </li>
        ))}
      </AlbumGrid>
    </div>
  );
}

export function DiscoverPage() {
  const [params] = useSearchParams();
  const page = parsePage(params.get(PAGE_PARAM));
  const sort = parseSort(params.get(SORT_PARAM));
  const titleBase = sort === "top_rated" ? "Discover · top rated" : "Discover";
  useDocumentTitle(page === 1 ? titleBase : `${titleBase} · page ${page}`);
  const query = useDiscoverAlbumsListQuery({ sort, size: PAGE_SIZE, page });
  const data = query.currentData;
  const pageCount = data === undefined ? 0 : Math.ceil(data.total / PAGE_SIZE);

  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [page, sort]);

  return (
    <>
      {page === 1 ? (
        <Hero />
      ) : (
        <PageHeader
          eyebrow="Discover"
          title={`Page ${page}`}
          description="More from the catalog."
        />
      )}
      <section className={styles.section} aria-labelledby="popular-title">
        <TabLinks label="Rank albums by" active={sort} tabs={SORT_TABS} />
        <SectionHeading data={data} sort={sort} />
        <DiscoverAlbums query={query} page={page} sort={sort} />
        {data !== undefined && data.items.length === 0 && page > 1 && (
          <ButtonLink to={firstPageHref(sort)}>Back to the first page</ButtonLink>
        )}
        <Pagination page={page} pageCount={pageCount} label="Discover pages" />
        {data !== undefined && <CatalogAttribution attribution={data.attribution} />}
      </section>
    </>
  );
}
