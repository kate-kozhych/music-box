import { useEffect, useId, useState } from "react";

import { useAlbumsSearchQuery } from "@/api/generated/coreApi";
import type { AlbumSummary } from "@/api/generated/coreApi";
import { Button } from "@/shared/ui/Button";
import { CoverArt } from "@/shared/ui/CoverArt";

import styles from "./posts.module.css";

export type PickedAlbum = Pick<
  AlbumSummary,
  "id" | "mbid" | "title" | "artist_credit" | "cover_url"
>;

const DEBOUNCE_MS = 350;

function AlbumChip({ album }: { album: PickedAlbum }) {
  return (
    <span className={styles.albumChip}>
      <CoverArt
        mbid={album.mbid}
        title={album.title}
        artistCredit={album.artist_credit}
        coverUrl={album.cover_url}
        size={40}
      />
      <span className={styles.albumChipText}>
        <span className={styles.albumChipTitle}>{album.title}</span>
        <span className={styles.albumChipArtist}>{album.artist_credit}</span>
      </span>
    </span>
  );
}

function Results({ query, onPick }: { query: string; onPick: (album: PickedAlbum) => void }) {
  const { currentData, isFetching, isError } = useAlbumsSearchQuery({ q: query, size: 6 });
  if (isError) {
    return <p className={styles.hint}>Search isn&apos;t available right now.</p>;
  }
  if (currentData === undefined) {
    return <p className={styles.hint}>{isFetching ? "Searching…" : ""}</p>;
  }
  const local = currentData.items.filter(
    (item): item is typeof item & { id: string } => item.id !== null,
  );
  if (local.length === 0) {
    return <p className={styles.hint}>No albums in musicbox match “{query}”.</p>;
  }
  return (
    <ul className={styles.pickList} aria-label="Matching albums">
      {local.map((album) => (
        <li key={album.id}>
          <button
            type="button"
            className={styles.pick}
            onClick={() => {
              onPick(album);
            }}
          >
            <AlbumChip album={album} />
            <span className="visually-hidden">Attach</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function AlbumPicker({
  value,
  onChange,
  error,
}: {
  value: PickedAlbum | null;
  onChange: (album: PickedAlbum | null) => void;
  error?: string | null | undefined;
}) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(draft.trim());
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [draft]);

  if (value !== null) {
    return (
      <div className={styles.picker}>
        <p className={styles.label}>Album</p>
        <div className={styles.picked}>
          <AlbumChip album={value} />
          <Button
            variant="ghost"
            onClick={() => {
              onChange(null);
            }}
          >
            Remove album<span className="visually-hidden"> {value.title}</span>
          </Button>
        </div>
        {error !== null && error !== undefined && (
          <p id={errorId} className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className={styles.picker}>
      <label htmlFor={inputId} className={styles.label}>
        Album (optional)
      </label>
      <input
        id={inputId}
        type="search"
        className={styles.search}
        placeholder="Search albums to attach one"
        value={draft}
        autoComplete="off"
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
      />
      {error !== null && error !== undefined && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
      {query.length >= 2 && query.length <= 100 && (
        <Results
          query={query}
          onPick={(album) => {
            setDraft("");
            setQuery("");
            onChange(album);
          }}
        />
      )}
    </div>
  );
}
