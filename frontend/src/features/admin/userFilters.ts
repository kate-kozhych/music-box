import { PAGE_PARAM, parsePage } from "@/shared/paths";

export const USERNAME_MAX = 30;
export const USERS_PAGE_SIZE = 20;

export type Role = "USER" | "ADMIN";
export type Status = "active" | "blocked";
export type Sort = "created_at" | "username";

export type UserFilters = {
  username: string;
  role: Role | null;
  status: Status | null;
  sort: Sort;
  page: number;
};

function oneOf<T extends string>(value: string | null, options: readonly T[]): T | null {
  return options.find((option) => option === value) ?? null;
}

export function readFilters(params: URLSearchParams): UserFilters {
  return {
    username: (params.get("username") ?? "").trim().slice(0, USERNAME_MAX),
    role: oneOf(params.get("role"), ["USER", "ADMIN"] as const),
    status: oneOf(params.get("status"), ["active", "blocked"] as const),
    sort: oneOf(params.get("sort"), ["created_at", "username"] as const) ?? "created_at",
    page: parsePage(params.get(PAGE_PARAM)),
  };
}

export function writeFilters(filters: Omit<UserFilters, "page">): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.username !== "") {
    params.set("username", filters.username);
  }
  if (filters.role !== null) {
    params.set("role", filters.role);
  }
  if (filters.status !== null) {
    params.set("status", filters.status);
  }
  if (filters.sort !== "created_at") {
    params.set("sort", filters.sort);
  }
  return params;
}

export function queryArgs(filters: UserFilters) {
  return {
    sort: filters.sort,
    page: filters.page,
    size: USERS_PAGE_SIZE,
    ...(filters.username === "" ? {} : { username: filters.username }),
    ...(filters.role === null ? {} : { role: filters.role }),
    ...(filters.status === null ? {} : { status: filters.status }),
  };
}
