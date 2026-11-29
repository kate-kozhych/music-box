import { Link, useLocation, useParams } from "react-router";

import { useAlbumsRetrieveQuery } from "@/api/generated/coreApi";
import type { AlbumDetail, RecentReview } from "@/api/generated/coreApi";
import { problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { loginPath } from "@/app/routing/returnTo";
import { useAppSelector } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { profilePath } from "@/shared/paths";
import { Avatar } from "@/shared/ui/Avatar";
import { CoverArt } from "@/shared/ui/CoverArt";
import { EmptyState, LoadingState, QueryErrorState } from "@/shared/ui/States";

import {
  formatAverage,
  formatReleaseDate,
  formatShortDate,
  formatStars,
  releaseTypeLabel,
} from "./albumFormat";
import styles from "./album.module.css";
import { CatalogAttribution } from "./CatalogAttribution";
import { RatingHistogram } from "./RatingHistogram";
import { AlbumRatingControl } from "@/features/ratings/AlbumRatingControl";

const countFormat = new Intl.NumberFormat();

function AlbumHeader({ album }: { album: AlbumDetail }) {
  const released = formatReleaseDate(album.release_date, album.release_date_precision);
  return (
    <header className={styles.header}>
      <div className={styles.cover}>
        <CoverArt
          mbid={album.mbid}
          title={album.title}
          artistCredit={album.artist_credit}
          coverUrl={album.cover_url_500 ?? album.cover_url}
        />
      </div>
      <div className={styles.facts}>
        <p className={styles.eyebrow}>{releaseTypeLabel(album.type, album.secondary_types)}</p>
        <h1 className={styles.title} tabIndex={-1} data-page-heading>
          {album.title}
        </h1>
        <p className={styles.artist}>{album.artist_credit}</p>
        <dl className={styles.meta}>
          <div>
            <dt>Released</dt>
            <dd>{released ?? "Unknown"}</dd>
          </div>
          {album.genres.length > 0 && (
            <div>
              <dt>Genres</dt>
              <dd>
                <ul className={styles.genres}>
                  {album.genres.map((genre) => (
                    <li key={genre.slug}>{genre.name}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>
      </div>
    </header>
  );
}

function Ratings({ album }: { album: AlbumDetail }) {
  const average = formatAverage(album.stats.average);
  return (
    <section className={styles.panel} aria-labelledby="ratings-title">
      <h2 id="ratings-title" className={styles.panelTitle}>
        Community rating
      </h2>
      {average === null ? (
        <p className={styles.average}>No ratings yet</p>
      ) : (
        <p className={styles.average}>
          <span className={styles.averageValue}>{average}</span>
          <span className={styles.muted}>
            {" "}
            out of 5 · {countFormat.format(album.stats.count)}{" "}
            {album.stats.count === 1 ? "rating" : "ratings"}
          </span>
        </p>
      )}
      <RatingHistogram distribution={album.stats.distribution} />
    </section>
  );
}

function YourActivity({ album }: { album: AlbumDetail }) {
  const user = useAppSelector((state) => state.auth.user);
  const location = useLocation();
  return (
    <section className={styles.panel} aria-labelledby="activity-title">
      <h2 id="activity-title" className={styles.panelTitle}>
        Your activity
      </h2>
      {user === null ? (
        <p className={styles.muted}>
          <Link to={loginPath(location)}>Log in</Link> to rate, review and log this album.
        </p>
      ) : (
        <>
          <AlbumRatingControl
            key={user.id}
            albumId={album.id}
            albumTitle={album.title}
            serverValue={album.viewer.rating}
          />
          <dl className={styles.activity}>
            <div>
              <dt>Your review</dt>
              <dd>
                {album.viewer.review_id === null ? (
                  "Not reviewed"
                ) : (
                  <Link to={`/reviews/${encodeURIComponent(album.viewer.review_id)}`}>
                    Open your review
                  </Link>
                )}
              </dd>
            </div>
            <div>
              <dt>Logged</dt>
              <dd>
                {album.viewer.diary_count === 0
                  ? "Not in your diary"
                  : `${album.viewer.diary_count} ${album.viewer.diary_count === 1 ? "time" : "times"}`}
              </dd>
            </div>
          </dl>
          <p className={styles.future}>Writing reviews and logging listens arrive next.</p>
        </>
      )}
    </section>
  );
}

function ReviewPreview({ review }: { review: RecentReview }) {
  return (
    <li className={styles.review}>
      <div className={styles.reviewHead}>
        <Avatar
          name={review.author.display_name}
          seed={review.author.user_id}
          url={review.author.avatar_url}
          size="sm"
          decorative
        />
        <div>
          <Link to={profilePath(review.author.username)} className={styles.reviewAuthor}>
            {review.author.display_name}
          </Link>
          <p className={styles.reviewMeta}>
            {review.rating !== null && <span>{formatStars(review.rating)} · </span>}
            <time dateTime={review.created_at}>{formatShortDate(review.created_at)}</time>
            {review.edited && " · edited"}
          </p>
        </div>
      </div>
      <p className={styles.reviewBody}>
        {review.body}
        {review.truncated && "…"}
      </p>
      <Link to={`/reviews/${encodeURIComponent(review.id)}`} className={styles.reviewLink}>
        Read review<span className="visually-hidden"> by {review.author.display_name}</span>
      </Link>
    </li>
  );
}

function Reviews({ album }: { album: AlbumDetail }) {
  return (
    <section className={styles.reviews} aria-labelledby="reviews-title">
      <div className={styles.reviewsHead}>
        <h2 id="reviews-title" className={styles.panelTitle}>
          Recent reviews
        </h2>
        {album.recent_reviews.length > 0 && (
          <Link to={`/albums/${encodeURIComponent(album.id)}/reviews`}>All reviews</Link>
        )}
      </div>
      {album.recent_reviews.length === 0 ? (
        <EmptyState title="No reviews yet" description="Reviews from listeners will appear here." />
      ) : (
        <ul className={styles.reviewList}>
          {album.recent_reviews.map((review) => (
            <ReviewPreview key={review.id} review={review} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function AlbumPage() {
  const { albumId = "" } = useParams();
  const { data, error, isLoading, refetch } = useAlbumsRetrieveQuery({
    albumId: encodeURIComponent(albumId),
  });
  useDocumentTitle(data === undefined ? "Album" : `${data.title} by ${data.artist_credit}`);

  if (isLoading) {
    return <LoadingState label="Loading album" />;
  }
  if (problemKind(error) === "not_found" || problemKind(error) === "validation") {
    return <NotFoundPage />;
  }
  if (error !== undefined || data === undefined) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  return (
    <article className={styles.album}>
      <AlbumHeader album={data} />
      <div className={styles.columns}>
        <Ratings album={data} />
        <YourActivity album={data} />
      </div>
      <Reviews album={data} />
      <CatalogAttribution attribution={data.attribution} entityUrl={data.source.url} />
    </article>
  );
}
