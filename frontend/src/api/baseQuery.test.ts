import type { BaseQueryApi } from "@reduxjs/toolkit/query";

import {
  LOGOUT_URL,
  REFRESH_URL,
  baseQueryWithReauth,
  endSession,
  refreshAccessToken,
  setSessionEndedHandler,
} from "@/api/baseQuery";
import { coreApi } from "@/api/generated/coreApi";
import { clearAccessToken, getAccessToken, setAccessToken } from "@/api/tokenStore";
import { store } from "@/app/store";
import { initialiseSession, logout } from "@/features/auth/session";

type Handler = (url: string, headers: Headers) => Response | Promise<Response>;

const calls: { url: string; authorization: string | null; csrf: string | null }[] = [];
const ended = jest.fn();

const api = {
  signal: new AbortController().signal,
  abort: () => {},
  dispatch: () => {},
  getState: () => ({}),
  extra: undefined,
  endpoint: "test",
  type: "query",
} as unknown as BaseQueryApi;

function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function token(value: string): Response {
  return json(200, { access_token: value, expires_in: 900 });
}

function serve(handler: Handler): void {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : null;
    const url = new URL(request?.url ?? String(input), "http://localhost").pathname;
    const headers = new Headers(request?.headers ?? init?.headers);
    calls.push({
      url,
      authorization: headers.get("Authorization"),
      csrf: headers.get("X-CSRF"),
    });
    return handler(url, headers);
  });
}

function query(url = "/api/v1/albums") {
  return baseQueryWithReauth(url, api, {});
}

function callsTo(url: string) {
  return calls.filter((call) => call.url === url);
}

function requireToken(valid: string, refresh: Handler): Handler {
  return (url, headers) => {
    if (url === REFRESH_URL) {
      return refresh(url, headers);
    }
    return headers.get("Authorization") === `Bearer ${valid}` ? json(200) : json(401);
  };
}

beforeEach(() => {
  calls.length = 0;
  ended.mockReset();
  clearAccessToken();
  setSessionEndedHandler(ended);
});

test("generated endpoints reach the documented path", async () => {
  serve(() => json(200, { items: [] }));

  await store.dispatch(coreApi.endpoints.albumsSearch.initiate({ q: "homogenic" }));

  expect(calls.map((call) => call.url)).toEqual(["/api/v1/albums"]);
});

test("concurrent 401s share one refresh and every request is replayed", async () => {
  setAccessToken("old", 900);
  serve(requireToken("new", () => token("new")));

  const results = await Promise.all([query(), query(), query()]);

  expect(results.every((result) => result.error === undefined)).toBe(true);
  expect(callsTo(REFRESH_URL)).toEqual([{ url: REFRESH_URL, authorization: null, csrf: "1" }]);
});

test("a late 401 for an already replaced token is replayed without a refresh", async () => {
  setAccessToken("old", 900);
  serve((_url, headers) => {
    if (headers.get("Authorization") === "Bearer old") {
      setAccessToken("new", 900);
      return json(401);
    }
    return json(200);
  });

  const result = await query();

  expect(result.error).toBeUndefined();
  expect(callsTo(REFRESH_URL)).toHaveLength(0);
});

test("a rejected refresh ends the session once", async () => {
  setAccessToken("old", 900);
  serve(requireToken("new", () => json(401)));

  const results = await Promise.all([query(), query()]);

  expect(results.map((result) => result.error?.status)).toEqual([401, 401]);
  expect(ended).toHaveBeenCalledTimes(1);
  expect(getAccessToken()).toBeNull();
});

test.each([
  ["a server error", () => json(503)],
  ["rate limiting", () => json(429)],
  ["a network failure", () => Promise.reject(new TypeError("offline"))],
])("%s during refresh keeps the session", async (_name, refresh) => {
  setAccessToken("old", 900);
  serve(requireToken("new", refresh));

  const result = await query();

  expect(result.error?.status).toBe(401);
  expect(ended).not.toHaveBeenCalled();
  expect(getAccessToken()).toBe("old");
});

test("a guest 401 is returned without a refresh or a cache reset", async () => {
  serve(() => json(401));

  const result = await query();

  expect(result.error?.status).toBe(401);
  expect(callsTo(REFRESH_URL)).toHaveLength(0);
  expect(ended).not.toHaveBeenCalled();
});

test("a persistent 401 is replayed once and returned", async () => {
  setAccessToken("old", 900);
  serve((url) => (url === REFRESH_URL ? token("new") : json(401)));

  const result = await query();

  expect(result.error?.status).toBe(401);
  expect(callsTo("/api/v1/albums")).toHaveLength(2);
  expect(callsTo(REFRESH_URL)).toHaveLength(1);
  expect(ended).not.toHaveBeenCalled();
});

test("wrong credentials are not refreshed or replayed", async () => {
  setAccessToken("old", 900);
  serve((url) => (url === REFRESH_URL ? token("new") : json(401)));

  await query("/api/v1/auth/login");

  expect(calls.map((call) => call.url)).toEqual(["/api/v1/auth/login"]);
});

test("a request from an ended session is not replayed for the next user", async () => {
  setAccessToken("first-user", 900);
  serve(() => {
    endSession();
    setAccessToken("second-user", 900);
    return json(401);
  });

  const result = await query();

  expect(result.error?.status).toBe(401);
  expect(calls).toHaveLength(1);
});

test("a refresh that completes after the session ended is discarded", async () => {
  setAccessToken("old", 900);
  serve(() => {
    endSession();
    return token("resurrected");
  });

  await expect(refreshAccessToken()).resolves.toBe("unavailable");
  expect(getAccessToken()).toBeNull();
});

test("refreshes are serialised across tabs when Web Locks are available", async () => {
  const request = jest.fn((_name: string, task: () => Promise<unknown>) => task());
  Object.defineProperty(navigator, "locks", { value: { request }, configurable: true });
  serve(() => token("new"));

  try {
    await expect(refreshAccessToken()).resolves.toBe("refreshed");
  } finally {
    Reflect.deleteProperty(navigator, "locks");
  }

  expect(request).toHaveBeenCalledWith("musicbox-refresh", expect.any(Function));
});

test("logout waits for a pending refresh and revokes the newest access token", async () => {
  setAccessToken("old", 900);
  serve((url) => (url === REFRESH_URL ? token("new") : new Response(null, { status: 204 })));

  const pending = refreshAccessToken();
  await logout(store.dispatch);
  await pending;

  expect(callsTo(LOGOUT_URL)).toEqual([
    { url: LOGOUT_URL, authorization: "Bearer new", csrf: "1" },
  ]);
  expect(getAccessToken()).toBeNull();
  expect(store.getState().auth.user).toBeNull();
});

test("logout ends the local session when the server is unreachable", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  setAccessToken("old", 900);
  serve(() => Promise.reject(new TypeError("offline")));

  await logout(store.dispatch);

  expect(getAccessToken()).toBeNull();
  expect(ended).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});

test("boot restores the signed-in account", async () => {
  const account = { id: "1", username: "ann", display_name: "Ann", role: "USER" };
  serve((url) => (url === REFRESH_URL ? token("new") : json(200, account)));

  await initialiseSession(store.dispatch);

  expect(store.getState().auth).toEqual({
    user: { ...account, avatar_url: null },
    status: "authenticated",
  });
});

test("boot settles when the account request fails", async () => {
  serve((url) => (url === REFRESH_URL ? token("new") : Promise.reject(new TypeError("offline"))));

  await expect(initialiseSession(store.dispatch)).resolves.toBeUndefined();

  expect(store.getState().auth.status).toBe("unavailable");
  expect(getAccessToken()).toBe("new");
});
