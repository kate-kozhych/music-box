export const RETURN_PARAM = "next";

const AUTH_PAGES = ["/login", "/register"];

function hasControlCharacters(value: string): boolean {
  return [...value].some((character) => character.charCodeAt(0) < 0x20 || character === "\\");
}

export function safeReturnPath(raw: string | null | undefined, fallback = "/"): string {
  if (raw === null || raw === undefined || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallback;
  }
  if (hasControlCharacters(raw)) {
    return fallback;
  }
  const path = raw.split(/[?#]/)[0] ?? "";
  return AUTH_PAGES.includes(path) ? fallback : raw;
}

export function loginPath(location: { pathname: string; search: string; hash: string }): string {
  const target = `${location.pathname}${location.search}${location.hash}`;
  return `/login?${new URLSearchParams({ [RETURN_PARAM]: target }).toString()}`;
}
