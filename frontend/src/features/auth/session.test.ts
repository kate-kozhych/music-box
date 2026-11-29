import { baseQueryWithReauth, refreshAccessToken } from "@/api/baseQuery";
import type { BaseQueryApi } from "@reduxjs/toolkit/query";
import { getAccessToken, setAccessToken } from "@/api/tokenStore";
import { store } from "@/app/store";
import { followOtherTabs, initialiseSession, logout, startSession } from "@/features/auth/session";
import { callsTo, json, jwt, serve } from "@/test/http";
import { ann, resetSession, signIn } from "@/test/renderApp";

const REFRESH = "/api/v1/auth/refresh";
const LOGOUT = "/api/v1/auth/logout";
const bob = { ...ann, id: "user-bob", username: "bob", display_name: "Bob" };

const api = {
  signal: new AbortController().signal,
  abort: () => {},
  dispatch: () => {},
  getState: () => ({}),
  extra: undefined,
  endpoint: "test",
  type: "query",
} as unknown as BaseQueryApi;

function token(subject: string): Response {
  return json(200, { access_token: jwt(subject), expires_in: 900 });
}

function otherTab(): BroadcastChannel {
  return new BroadcastChannel("musicbox-session");
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

beforeEach(() => {
  resetSession();
});

test("US-003 boot without a refresh cookie settles as a guest", async () => {
  serve(() => json(401, { code: "token_invalid" }));

  await initialiseSession(store.dispatch);

  expect(store.getState().auth).toEqual({ user: null, status: "guest" });
});

test.each([
  ["a server error", () => json(503)],
  ["a network failure", () => Promise.reject(new TypeError("offline"))],
])("US-003 %s at boot keeps the session restorable", async (_name, refresh) => {
  serve(refresh);

  await initialiseSession(store.dispatch);

  expect(store.getState().auth.status).toBe("unavailable");
});

test("US-003 a refresh that returns another user's token never joins this session", async () => {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
  serve(() => token(bob.id));

  await expect(refreshAccessToken()).resolves.toBe("switched");
  expect(getAccessToken()).toBe(jwt(ann.id));
});

test("US-003 an authenticated 401 answered with another user's token ends the session", async () => {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
  serve(({ url }) => (url === REFRESH ? token(bob.id) : json(401)));

  const result = await baseQueryWithReauth("/api/v1/feed", api, {});

  expect(result.error?.status).toBe(401);
  expect(getAccessToken()).toBeNull();
  expect(store.getState().auth.user).toBeNull();
});

test("US-003 an expired access token is refreshed before the request is sent", async () => {
  setAccessToken(jwt(ann.id), 0);
  serve(({ url }) => (url === REFRESH ? token(ann.id) : json(200)));

  await baseQueryWithReauth("/api/v1/feed", api, {});

  expect(callsTo(REFRESH)).toHaveLength(1);
  expect(callsTo("/api/v1/feed")[0]?.authorization).toBe(`Bearer ${jwt(ann.id)}`);
});

test("US-003 a 401 that lands during logout cannot resurrect the session", async () => {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
  let releaseLogout: () => void = () => {};
  serve(({ url }) => {
    if (url === LOGOUT) {
      return new Promise((resolve) => {
        releaseLogout = () => {
          resolve(new Response(null, { status: 204 }));
        };
      });
    }
    return url === REFRESH ? token(ann.id) : json(401);
  });

  const leaving = logout(store.dispatch);
  await settle();
  const late = await baseQueryWithReauth("/api/v1/feed", api, {});
  releaseLogout();
  await leaving;

  expect(late.error?.status).toBe(401);
  expect(callsTo(REFRESH)).toHaveLength(0);
  expect(getAccessToken()).toBeNull();
  expect(store.getState().auth.user).toBeNull();
});

test("US-003 logging out in another tab ends this tab's session without a server call", async () => {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
  serve(() => json(500));
  const unsubscribe = followOtherTabs(store.dispatch, store.getState);
  const tab = otherTab();

  tab.postMessage({ type: "signed-out" });
  await settle();
  unsubscribe();
  tab.close();

  expect(getAccessToken()).toBeNull();
  expect(store.getState().auth.user).toBeNull();
  expect(callsTo(LOGOUT)).toHaveLength(0);
});

test("US-003 a different user signing in elsewhere replaces this tab's session and caches", async () => {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
  serve(({ url }) => (url === REFRESH ? token(bob.id) : json(200, bob)));
  const unsubscribe = followOtherTabs(store.dispatch, store.getState);
  const tab = otherTab();

  tab.postMessage({ type: "signed-in", userId: bob.id });
  await settle();
  unsubscribe();
  tab.close();

  expect(store.getState().auth.user?.id).toBe(bob.id);
  expect(getAccessToken()).toBe(jwt(bob.id));
});

test("US-003 the same user signing in elsewhere keeps this tab as it is", async () => {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
  serve(() => json(500));
  const unsubscribe = followOtherTabs(store.dispatch, store.getState);
  const tab = otherTab();

  tab.postMessage({ type: "signed-in", userId: ann.id });
  await settle();
  unsubscribe();
  tab.close();

  expect(callsTo(REFRESH)).toHaveLength(0);
  expect(getAccessToken()).toBe(jwt(ann.id));
});

test("signing in drops responses cached for the previous visitor", async () => {
  serve(() => json(200, { items: [], page: 1, size: 20, total: 0, attribution: {} }));
  const { coreApi } = await import("@/api/generated/coreApi");
  await store.dispatch(coreApi.endpoints.discoverAlbumsList.initiate({}));
  expect(Object.keys(store.getState().coreApi.queries)).not.toHaveLength(0);

  startSession(store.dispatch, {
    user: { ...ann, email: "a@x", bio: "", created_at: "", avatar_url: null },
    access_token: jwt(ann.id),
    expires_in: 900,
  });

  expect(Object.keys(store.getState().coreApi.queries)).toHaveLength(0);
  expect(store.getState().auth.user?.id).toBe(ann.id);
});
