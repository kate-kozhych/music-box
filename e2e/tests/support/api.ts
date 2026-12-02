import { expect, type APIRequestContext, type APIResponse } from "@playwright/test";

export const PASSWORD = "E2e-Passw0rd";
export const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "Listen-Demo-2026";
export const ADMIN = {
  username: process.env.E2E_ADMIN_USERNAME ?? "admin",
  password: process.env.E2E_ADMIN_PASSWORD ?? "change-me-Admin-Passw0rd",
};

const API = "/api/v1";
let counter = 0;

export type Account = {
  username: string;
  displayName: string;
  email: string;
  password: string;
  id: string;
  token: string;
};

export function uniqueName(prefix: string): string {
  counter += 1;
  const stamp = Date.now().toString(36).slice(-6);
  const random = Math.floor(Math.random() * 36 ** 4).toString(36);
  return `${prefix}_${stamp}${random}${counter}`.slice(0, 30);
}

async function json<T>(response: APIResponse, expected: number[] = [200, 201]): Promise<T> {
  expect(expected, `${response.url()} → ${response.status()} ${await response.text()}`).toContain(
    response.status(),
  );
  return (await response.json()) as T;
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export async function login(
  request: APIRequestContext,
  identifier: string,
  password: string,
): Promise<{ token: string; id: string }> {
  const body = await json<{ access_token: string; user: { id: string } }>(
    await request.post(`${API}/auth/login`, { data: { identifier, password } }),
  );
  return { token: body.access_token, id: body.user.id };
}

export async function createAccount(request: APIRequestContext, prefix = "e2e"): Promise<Account> {
  const username = uniqueName(prefix);
  const displayName = `E2E ${username.slice(-8)}`;
  const email = `${username}@e2e.musicbox.example.com`;
  await json(
    await request.post(`${API}/auth/register`, {
      data: { username, email, display_name: displayName, password: PASSWORD },
    }),
  );
  const session = await login(request, username, PASSWORD);
  await waitForProfile(request, username);
  return { username, displayName, email, password: PASSWORD, ...session };
}

export async function waitForProfile(request: APIRequestContext, username: string): Promise<void> {
  await expect
    .poll(async () => (await request.get(`${API}/users/${username}`)).status(), {
      message: `Core projection for ${username}`,
      timeout: 15_000,
    })
    .toBe(200);
}

export async function adminToken(request: APIRequestContext): Promise<string> {
  return (await login(request, ADMIN.username, ADMIN.password)).token;
}

export async function findAlbum(
  request: APIRequestContext,
  query: string,
): Promise<{ id: string; title: string }> {
  const body = await json<{ items: { id: string; title: string }[] }>(
    await request.get(`${API}/albums`, { params: { q: query } }),
  );
  const album = body.items.find((item) => item.title === query) ?? body.items[0];
  expect(album, `album matching ${query}`).toBeDefined();
  return album!;
}

export async function follow(request: APIRequestContext, who: Account, username: string) {
  const response = await request.put(`${API}/users/${username}/follow`, {
    headers: bearer(who.token),
  });
  expect([200, 201, 204]).toContain(response.status());
}

export async function createPost(
  request: APIRequestContext,
  author: Account,
  body: string,
  albumId?: string,
): Promise<{ id: string }> {
  return json(
    await request.post(`${API}/posts`, {
      headers: bearer(author.token),
      data: albumId ? { body, album_id: albumId } : { body },
    }),
  );
}

export async function createReview(
  request: APIRequestContext,
  author: Account,
  albumId: string,
  body: string,
): Promise<{ id: string }> {
  return json(
    await request.post(`${API}/albums/${albumId}/reviews`, {
      headers: bearer(author.token),
      data: { body },
    }),
  );
}

export async function likePost(request: APIRequestContext, who: Account, postId: string) {
  const response = await request.put(`${API}/posts/${postId}/like`, {
    headers: bearer(who.token),
  });
  expect([200, 201, 204]).toContain(response.status());
}

export async function commentOnPost(
  request: APIRequestContext,
  who: Account,
  postId: string,
  body: string,
) {
  await json(
    await request.post(`${API}/posts/${postId}/comments`, {
      headers: bearer(who.token),
      data: { body },
    }),
  );
}

export async function unreadCount(request: APIRequestContext, who: Account): Promise<number> {
  const response = await request.get(`${API}/notifications/unread-count`, {
    headers: bearer(who.token),
  });
  if (response.status() !== 200) {
    return -1;
  }
  return ((await response.json()) as { count: number }).count;
}

export async function waitForUnread(
  request: APIRequestContext,
  who: Account,
  atLeast: number,
  timeout = 20_000,
): Promise<void> {
  await expect
    .poll(() => unreadCount(request, who), {
      message: `${who.username} unread notifications`,
      timeout,
    })
    .toBeGreaterThanOrEqual(atLeast);
}
