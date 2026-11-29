import { useDiscoverAlbumsListQuery } from "@/api/generated/coreApi";
import { useAppSelector } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { AlbumCard, AlbumGrid } from "@/shared/ui/AlbumCard";
import { ButtonLink } from "@/shared/ui/Button";
import { EmptyState, QueryErrorState, SkeletonGrid } from "@/shared/ui/States";
import { Wordmark } from "@/shared/ui/Wordmark";

import styles from "./discover.module.css";

const PAGE_SIZE = 24;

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

function PopularAlbums() {
  const { data, error, isLoading, isFetching, refetch } = useDiscoverAlbumsListQuery({
    sort: "popular",
    size: PAGE_SIZE,
  });

  if (isLoading) {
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
    return (
      <EmptyState
        title="No albums in the catalog yet"
        description="Once albums are imported they will appear here."
      />
    );
  }
  return (
    <div aria-busy={isFetching}>
      <AlbumGrid label="Popular albums">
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
  useDocumentTitle("Discover");
  return (
    <>
      <Hero />
      <section className={styles.section} aria-labelledby="popular-title">
        <div className={styles.sectionHeader}>
          <h2 id="popular-title" className={styles.sectionTitle}>
            Popular on musicbox
          </h2>
          <p className={styles.sectionHint}>Ranked by how many listeners rated them.</p>
        </div>
        <PopularAlbums />
      </section>
    </>
  );
}
