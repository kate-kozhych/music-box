export const PAGE_PARAM = "page";
export const QUERY_PARAM = "q";
export const SEARCH_TYPE_PARAM = "type";
export const SORT_PARAM = "sort";

export function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

export function albumPath(album: { id: string | null; mbid: string }): string {
  return album.id === null
    ? `/albums/mbid/${encodeURIComponent(album.mbid)}`
    : `/albums/${encodeURIComponent(album.id)}`;
}

export function artistPath(artistId: string): string {
  return `/artists/${encodeURIComponent(artistId)}`;
}

export function profilePath(username: string): string {
  return `/u/${encodeURIComponent(username)}`;
}

const MBID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isMbid(value: string): boolean {
  return MBID_PATTERN.test(value);
}

export function albumArgs(albumId: string): { albumId: string } {
  return { albumId: encodeURIComponent(albumId) };
}

export function diaryEntryPath(entryId: string): string {
  return `/diary/${encodeURIComponent(entryId)}`;
}

export function postPath(postId: string): string {
  return `/posts/${encodeURIComponent(postId)}`;
}

export function reviewPath(reviewId: string): string {
  return `/reviews/${encodeURIComponent(reviewId)}`;
}
