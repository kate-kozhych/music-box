import type { CSSProperties } from "react";

import { bucketRating } from "./albumFormat";
import styles from "./album.module.css";

export function RatingHistogram({ distribution }: { distribution: number[] }) {
  const peak = Math.max(1, ...distribution);
  const total = distribution.reduce((sum, value) => sum + value, 0);
  return (
    <figure className={styles.histogram}>
      <figcaption className={styles.histogramCaption}>Rating distribution</figcaption>
      <ol className={styles.bars}>
        {distribution.map((count, index) => {
          const rating = bucketRating(index);
          const share = count / peak;
          return (
            <li key={rating} className={styles.bar}>
              <span className="visually-hidden">
                {rating.toFixed(1)} stars: {count} {count === 1 ? "rating" : "ratings"}
              </span>
              <span
                className={styles.barFill}
                style={{ "--bar-share": share } as CSSProperties}
                aria-hidden="true"
              />
            </li>
          );
        })}
      </ol>
      <div className={styles.barScale} aria-hidden="true">
        <span>0.5</span>
        <span>5.0</span>
      </div>
      {total === 0 && <p className={styles.muted}>No ratings yet</p>}
    </figure>
  );
}
