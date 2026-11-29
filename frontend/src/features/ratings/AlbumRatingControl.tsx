import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { StarRating } from "@/shared/ui/StarRating";

import styles from "./ratings.module.css";
import { useAlbumRating } from "./useAlbumRating";

export function AlbumRatingControl({
  albumId,
  albumTitle,
  serverValue,
}: {
  albumId: string;
  albumTitle: string;
  serverValue: number | null;
}) {
  const online = useOnlineStatus();
  const { value, saving, error, choose } = useAlbumRating(albumId, serverValue);
  return (
    <div className={styles.control}>
      <StarRating
        label="Your rating"
        value={value}
        disabled={!online}
        onChange={(next) => {
          choose(next);
        }}
      />
      <div className={styles.row}>
        {value !== null && (
          <Button
            variant="ghost"
            disabled={!online}
            onClick={() => {
              choose(null);
            }}
          >
            Remove rating<span className="visually-hidden"> for {albumTitle}</span>
          </Button>
        )}
        <span className={styles.status} role="status">
          {saving ? "Saving…" : ""}
        </span>
      </div>
      {error !== null && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
