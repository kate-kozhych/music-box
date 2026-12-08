import { Fragment } from "react";
import { Link } from "react-router";

import type { ArtistRef } from "@/api/generated/coreApi";
import { artistPath } from "@/shared/paths";

import styles from "./album.module.css";

function creditMatchesArtists(credit: string, artists: readonly ArtistRef[]): boolean {
  return (
    artists.length > 0 &&
    artists.map((artist) => `${artist.name}${artist.join_phrase}`).join("") === credit
  );
}

export function ArtistCredit({
  credit,
  artists,
}: {
  credit: string;
  artists: readonly ArtistRef[];
}) {
  if (creditMatchesArtists(credit, artists)) {
    return (
      <p className={styles.artist}>
        {artists.map((artist) => (
          <Fragment key={artist.id}>
            <Link to={artistPath(artist.id)} className={styles.artistLink}>
              {artist.name}
            </Link>
            {artist.join_phrase}
          </Fragment>
        ))}
      </p>
    );
  }
  return (
    <>
      <p className={styles.artist}>{credit}</p>
      {artists.length > 0 && (
        <ul className={styles.artistLinks} aria-label="Credited artists">
          {artists.map((artist) => (
            <li key={artist.id}>
              <Link to={artistPath(artist.id)} className={styles.artistLink}>
                {artist.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
