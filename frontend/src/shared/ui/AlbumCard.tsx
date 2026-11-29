import type { ReactNode } from "react";
import { Link } from "react-router";

import { albumPath } from "@/shared/paths";

import { CoverArt } from "./CoverArt";
import styles from "./albumCard.module.css";

export type AlbumCardAlbum = {
  id: string | null;
  mbid: string;
  title: string;
  artist_credit: string;
  cover_url: string | null;
  year: number | null;
  type: string;
  average?: number | null;
  rating_count?: number;
};

const TYPE_LABELS: Record<string, string> = { ALBUM: "Album", EP: "EP" };

function formatAverage(average: number | null | undefined, count: number | undefined): string {
  if (average === null || average === undefined || count === undefined || count === 0) {
    return "No ratings yet";
  }
  return `★ ${average.toFixed(1)} · ${count} ${count === 1 ? "rating" : "ratings"}`;
}

export function AlbumCard({ album }: { album: AlbumCardAlbum }) {
  const meta = [album.year, TYPE_LABELS[album.type] ?? album.type].filter(Boolean).join(" · ");
  return (
    <article className={styles.card}>
      <Link to={albumPath(album)} className={styles.link}>
        <CoverArt
          mbid={album.mbid}
          title={album.title}
          artistCredit={album.artist_credit}
          coverUrl={album.cover_url}
        />
        <h3 className={styles.title} title={album.title}>
          {album.title}
        </h3>
      </Link>
      <p className={styles.artist} title={album.artist_credit}>
        {album.artist_credit}
      </p>
      <p className={styles.meta}>{meta}</p>
      {album.rating_count !== undefined && (
        <p className={styles.meta}>{formatAverage(album.average, album.rating_count)}</p>
      )}
    </article>
  );
}

export function AlbumGrid({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul className={styles.grid} aria-label={label}>
      {children}
    </ul>
  );
}
