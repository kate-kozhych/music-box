import { useParams } from "react-router";

import { useArtistsRetrieveQuery } from "@/api/generated/coreApi";
import type { ArtistDetail } from "@/api/generated/coreApi";
import { problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { AlbumCard, AlbumGrid } from "@/shared/ui/AlbumCard";
import { EmptyState, LoadingState, QueryErrorState } from "@/shared/ui/States";

import styles from "./artist.module.css";
import { CatalogAttribution } from "./CatalogAttribution";

const COUNTRY_NAMES = new Intl.DisplayNames(undefined, { type: "region" });

function countryName(code: string): string {
  try {
    return COUNTRY_NAMES.of(code) ?? code;
  } catch {
    return code;
  }
}

function ArtistHeader({ artist }: { artist: ArtistDetail }) {
  const facts = [artist.type, artist.country === "" ? "" : countryName(artist.country)].filter(
    (fact) => fact !== "",
  );
  return (
    <header className={styles.header}>
      <p className={styles.eyebrow}>Artist</p>
      <h1 className={styles.title} tabIndex={-1} data-page-heading>
        {artist.name}
      </h1>
      {artist.disambiguation !== "" && (
        <p className={styles.disambiguation}>{artist.disambiguation}</p>
      )}
      {facts.length > 0 && <p className={styles.facts}>{facts.join(" · ")}</p>}
    </header>
  );
}

function ArtistAlbums({ artist }: { artist: ArtistDetail }) {
  return (
    <section className={styles.section} aria-labelledby="artist-albums-title">
      <div className={styles.sectionHeader}>
        <h2 id="artist-albums-title" className={styles.sectionTitle}>
          Albums and EPs in the local catalog
        </h2>
        <p className={styles.hint}>
          Only releases already stored in musicbox are listed, oldest first.{" "}
          <a href={artist.source.url} rel="noopener noreferrer" target="_blank">
            View on MusicBrainz
          </a>
        </p>
      </div>
      {artist.albums.length === 0 ? (
        <EmptyState
          title="No albums in the catalog yet"
          description="This artist has no Albums or EPs stored in musicbox."
        />
      ) : (
        <AlbumGrid label={`Albums and EPs by ${artist.name}`}>
          {artist.albums.map((album) => (
            <li key={album.id}>
              <AlbumCard album={album} />
            </li>
          ))}
        </AlbumGrid>
      )}
      {artist.albums_truncated && (
        <p className={styles.hint} role="note">
          Showing the first {artist.albums.length} releases. More are stored in the catalog; find
          them with album search.
        </p>
      )}
    </section>
  );
}

export function ArtistPage() {
  const { artistId = "" } = useParams();
  const { data, error, isLoading, refetch } = useArtistsRetrieveQuery({
    artistId: encodeURIComponent(artistId),
  });
  useDocumentTitle(data === undefined ? "Artist" : data.name);

  if (isLoading) {
    return <LoadingState label="Loading artist" />;
  }
  if (problemKind(error) === "not_found" || problemKind(error) === "validation") {
    return <NotFoundPage />;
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
  return (
    <article className={styles.artist}>
      <ArtistHeader artist={data} />
      <ArtistAlbums artist={data} />
      <CatalogAttribution
        attribution={data.attribution}
        entityUrl={data.source.url}
        entityLabel="this artist"
      />
    </article>
  );
}
