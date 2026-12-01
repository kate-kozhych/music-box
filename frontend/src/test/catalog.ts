export const attribution = {
  source: { name: "MusicBrainz", url: "https://musicbrainz.org" },
  text: "Music metadata from MusicBrainz.",
  licences: [
    {
      name: "CC0 1.0",
      url: "https://creativecommons.org/publicdomain/zero/1.0/",
      applies_to: "MusicBrainz core data",
    },
  ],
  cover_art: {
    name: "Cover Art Archive",
    url: "https://coverartarchive.org",
    text: "Cover art remains the property of its copyright holders.",
  },
};

export const ALBUM_MBID = "217ae580-5ebf-4f6c-8d59-f501525c8340";

export function albumStats(average: number | null, count: number) {
  return { average, count, distribution: [0, 0, 0, 0, 0, 0, 0, count, 0, 0] };
}

export function albumDetail(extra: Record<string, unknown> = {}) {
  return {
    id: "album-1",
    mbid: ALBUM_MBID,
    title: "Windowlicker",
    artists: [],
    artist_credit: "Aphex Twin",
    type: "EP",
    secondary_types: [],
    release_date: "1999",
    release_date_precision: "YEAR",
    genres: [],
    cover_url: null,
    cover_url_500: null,
    stats: albumStats(null, 0),
    recent_reviews: [],
    viewer: { rating: null, review_id: null, diary_count: 0 },
    source: { name: "MusicBrainz", url: `https://musicbrainz.org/release-group/${ALBUM_MBID}` },
    attribution,
    ...extra,
  };
}

export function albumSummary() {
  return {
    id: "album-1",
    mbid: ALBUM_MBID,
    title: "Windowlicker",
    artist_credit: "Aphex Twin",
    year: 1999,
    type: "EP",
    cover_url: null,
  };
}
