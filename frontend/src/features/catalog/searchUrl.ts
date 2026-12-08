import { PAGE_PARAM, QUERY_PARAM, SEARCH_TYPE_PARAM } from "@/shared/paths";

export type SearchType = "albums" | "users";

export function parseSearchType(value: string | null): SearchType {
  return value === "users" ? "users" : "albums";
}

export function searchHref(type: SearchType, query: string, page = 1): string {
  const params = new URLSearchParams();
  if (type === "users") {
    params.set(SEARCH_TYPE_PARAM, type);
  }
  if (query !== "") {
    params.set(QUERY_PARAM, query);
  }
  if (page > 1) {
    params.set(PAGE_PARAM, String(page));
  }
  const search = params.toString();
  return search === "" ? "/search" : `/search?${search}`;
}

export function searchParamsFor(type: SearchType, query: string): Record<string, string> {
  const next: Record<string, string> = {};
  if (type === "users") {
    next[SEARCH_TYPE_PARAM] = type;
  }
  if (query !== "") {
    next[QUERY_PARAM] = query;
  }
  return next;
}
