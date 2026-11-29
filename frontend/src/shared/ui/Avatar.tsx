import { useState } from "react";
import type { CSSProperties } from "react";

import { hueFromId } from "./coverArtPlaceholder";
import styles from "./avatar.module.css";

export type AvatarSize = "xs" | "sm" | "md" | "lg";

export function Avatar({
  name,
  seed,
  url,
  size = "md",
  decorative = false,
}: {
  name: string;
  seed: string;
  url: string | null | undefined;
  size?: AvatarSize;
  decorative?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const label = decorative ? undefined : `${name}'s avatar`;
  if (url !== null && url !== undefined && url !== "" && url !== failedUrl) {
    return (
      <img
        className={`${styles.avatar} ${styles[size]}`}
        src={url}
        alt={label ?? ""}
        onError={() => {
          setFailedUrl(url);
        }}
      />
    );
  }
  const style = { "--avatar-hue": hueFromId(seed) } as CSSProperties;
  return (
    <span
      className={`${styles.avatar} ${styles.placeholder} ${styles[size]}`}
      style={style}
      role={decorative ? undefined : "img"}
      aria-label={label}
      aria-hidden={decorative || undefined}
    >
      <span aria-hidden="true">{[...name.trim()][0]?.toUpperCase() ?? "?"}</span>
    </span>
  );
}
