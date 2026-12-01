import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from "@reduxjs/toolkit/query";
import { fetchBaseQuery } from "@reduxjs/toolkit/query";

import {
  clearAccessToken,
  getAccessSubject,
  getAccessToken,
  getSessionEpoch,
  isAccessTokenExpired,
  setAccessToken,
  subjectOf,
} from "@/api/tokenStore";

export const API_BASE_URL = "/api/v1";
export const ACCOUNT_URL = `${API_BASE_URL}/account`;
export const REFRESH_URL = `${API_BASE_URL}/auth/refresh`;
export const LOGOUT_URL = `${API_BASE_URL}/auth/logout`;
export const CSRF_HEADER = "X-CSRF";
export const CSRF_VALUE = "1";
export const SESSION_LOCK = "musicbox-refresh";

const AUTH_PATH = `${API_BASE_URL}/auth/`;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;

export type RefreshOutcome = "refreshed" | "rejected" | "switched" | "unavailable";

type TokenResponse = { access_token: string; expires_in: number };

let onSessionEnded: () => void = () => {};
let refreshInFlight: Promise<RefreshOutcome> | null = null;

export function setSessionEndedHandler(handler: () => void): void {
  onSessionEnded = handler;
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: "/",
  credentials: "same-origin",
  prepareHeaders: (headers) => {
    const token = getAccessToken();
    if (token !== null) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return headers;
  },
});

export async function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  if ("locks" in navigator) {
    return navigator.locks.request(SESSION_LOCK, task);
  }
  return task();
}

async function requestRefresh(): Promise<RefreshOutcome> {
  const epoch = getSessionEpoch();
  const subject = getAccessSubject();
  const response = await fetch(REFRESH_URL, {
    method: "POST",
    credentials: "same-origin",
    headers: { [CSRF_HEADER]: CSRF_VALUE },
  });
  if (response.status === UNAUTHORIZED || response.status === FORBIDDEN) {
    return "rejected";
  }
  if (!response.ok) {
    return "unavailable";
  }
  const body = (await response.json()) as TokenResponse;
  if (typeof body.access_token !== "string" || epoch !== getSessionEpoch()) {
    return "unavailable";
  }
  if (subject !== null && subjectOf(body.access_token) !== subject) {
    return "switched";
  }
  setAccessToken(body.access_token, body.expires_in);
  return "refreshed";
}

async function runRefresh(): Promise<RefreshOutcome> {
  try {
    return await withSessionLock(requestRefresh);
  } catch {
    return "unavailable";
  }
}

export function refreshAccessToken(): Promise<RefreshOutcome> {
  refreshInFlight ??= runRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function settlePendingRefresh(): Promise<void> {
  await refreshInFlight;
}

export function endSession(): void {
  clearAccessToken();
  onSessionEnded();
}

function isAuthRequest(args: string | FetchArgs): boolean {
  return (typeof args === "string" ? args : args.url).startsWith(AUTH_PATH);
}

async function refreshForSession(epoch: number): Promise<RefreshOutcome> {
  const outcome = await refreshAccessToken();
  const sessionLost = outcome === "rejected" || outcome === "switched";
  if (sessionLost && epoch === getSessionEpoch() && getAccessToken() !== null) {
    endSession();
  }
  return outcome;
}

type RawResult = Awaited<ReturnType<typeof rawBaseQuery>>;

function withRetryAfter(result: RawResult): RawResult {
  const { error } = result;
  const header = result.meta?.response?.headers.get("Retry-After");
  const seconds = header === null || header === undefined ? NaN : Number(header);
  if (error === undefined || typeof error.status !== "number" || !Number.isFinite(seconds)) {
    return result;
  }
  const data = typeof error.data === "object" && error.data !== null ? error.data : {};
  return { ...result, error: { ...error, data: { ...data, retry_after_seconds: seconds } } };
}

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const epoch = getSessionEpoch();
  const isSameSession = () => epoch === getSessionEpoch();

  if (!isAuthRequest(args) && getAccessToken() !== null && isAccessTokenExpired()) {
    await refreshForSession(epoch);
  }
  if (!isSameSession()) {
    return { error: { status: UNAUTHORIZED, data: null } };
  }

  const tokenUsed = getAccessToken();
  const result = withRetryAfter(await rawBaseQuery(args, api, extraOptions));
  const shouldRefresh =
    result.error?.status === UNAUTHORIZED &&
    tokenUsed !== null &&
    !isAuthRequest(args) &&
    isSameSession();
  if (!shouldRefresh) {
    return result;
  }

  if (getAccessToken() === tokenUsed) {
    const outcome = await refreshForSession(epoch);
    if (outcome !== "refreshed") {
      return result;
    }
  }
  return isSameSession() ? withRetryAfter(await rawBaseQuery(args, api, extraOptions)) : result;
};
