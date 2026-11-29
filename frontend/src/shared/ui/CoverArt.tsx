import { useState } from "react";
import type { CSSProperties } from "react";

import { hueFromId, initialsOf, sleeveVariant } from "./coverArtPlaceholder";
import styles from "./coverArt.module.css";

export type CoverArtProps = {
  mbid: string;
  title: string;
  artistCredit: string;
  coverUrl?: string | null;
  size?: number;
};

export function CoverArt({ mbid, title, artistCredit, coverUrl, size }: CoverArtProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const alt = `Cover of ${title} by ${artistCredit}`;
  const box: CSSProperties = size === undefined ? {} : { width: size, height: size };
  const hasImage =
    coverUrl !== null && coverUrl !== undefined && coverUrl !== "" && coverUrl !== failedUrl;

  if (hasImage) {
    return (
      <img
        className={styles.cover}
        src={coverUrl}
        alt={alt}
        style={box}
        loading="lazy"
        decoding="async"
        onError={() => {
          setFailedUrl(coverUrl);
        }}
      />
    );
  }

  const sleeve = {
    ...box,
    "--sleeve-hue": hueFromId(mbid),
  } as CSSProperties;

  return (
    <div
      className={`${styles.sleeve} ${styles[`variant${sleeveVariant(mbid)}`] ?? ""}`}
      style={sleeve}
      role="img"
      aria-label={alt}
      data-placeholder="offline"
    >
      <span className={styles.disc} aria-hidden="true">
        <span className={styles.label}>{initialsOf(title)}</span>
      </span>
      <span className={styles.spine} aria-hidden="true" />
    </div>
  );
}
