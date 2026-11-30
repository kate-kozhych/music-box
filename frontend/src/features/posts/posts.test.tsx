import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { setAccessToken } from "@/api/tokenStore";
import { albumSummary } from "@/test/catalog";
import { post } from "@/test/content";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { admin, ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const annAuthor = { user_id: ann.id, username: "ann", display_name: "Ann", avatar_url: null };

type Handlers = Record<string, (call: RecordedCall) => Response | Promise<Response>>;

function route(handlers: Handlers) {
  serve((call) => {
    const handler = handlers[`${call.method} ${call.url}`] ?? handlers[call.url];
    return handler === undefined ? json(200, { items: [], next_cursor: null }) : handler(call);
  });
}

function profile(isSelf: boolean) {
  return {
    user_id: ann.id,
    username: "ann",
    display_name: "Ann",
    bio: "",
    avatar_url: null,
    joined_at: "2026-01-01T00:00:00Z",
    counts: { followers: 0, following: 0, reviews: 0, diary_entries: 0, ratings: 0, posts: 1 },
    favourites: { albums: [], artists: [] },
    viewer: { follows: isSelf ? null : false, is_self: isSelf },
  };
}

const search = {
  items: [{ ...albumSummary(), imported: true }],
  page: 1,
  size: 6,
  total: 1,
  external_status: "offline",
  attribution: {},
};

function signInAs(user = ann) {
  signIn(user);
  setAccessToken(jwt(user.id), 900);
}

beforeEach(() => {
  resetSession();
});

test("US-027 AC1/AC2 a post with an album found through search is published", async () => {
  signInAs();
  route({
    "/api/v1/users/ann": () => json(200, profile(true)),
    "/api/v1/albums": () => json(200, search),
    "POST /api/v1/posts": () => json(201, post({ id: "post-9", author: annAuthor })),
  });
  renderApp("/u/ann/posts");

  await userEvent.type(await screen.findByLabelText("What are you listening to?"), "On repeat");
  await userEvent.type(screen.getByLabelText("Album (optional)"), "window");
  await userEvent.click(await screen.findByRole("button", { name: /Windowlicker/ }));
  expect(screen.getByRole("button", { name: /Remove album/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Post" }));

  expect(await screen.findByRole("link", { name: "View post" })).toHaveAttribute(
    "href",
    "/posts/post-9",
  );
  expect(JSON.parse(callsTo("/api/v1/posts")[0]?.body ?? "{}")).toEqual({
    body: "On repeat",
    album_id: "album-1",
  });
  expect(screen.getByLabelText("What are you listening to?")).toHaveValue("");
});

test("US-027 AC3 empty and over-long posts are refused before sending", async () => {
  signInAs();
  route({ "/api/v1/users/ann": () => json(200, profile(true)) });
  renderApp("/u/ann/posts");

  await userEvent.click(await screen.findByRole("button", { name: "Post" }));
  expect(screen.getByText("Write something before posting.")).toBeInTheDocument();
  await userEvent.click(screen.getByLabelText("What are you listening to?"));
  await userEvent.paste("x".repeat(501));
  expect(screen.getByText(/^501\/500 characters/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Post" }));

  expect(screen.getByText("Use at most 500 characters.")).toBeInTheDocument();
  expect(callsTo("/api/v1/posts")).toHaveLength(0);
});

test.each([
  [json(422, { code: "unknown_album", status: 422 }), "That album isn't available any more."],
  [json(503, { code: "service_unavailable", status: 503 }), "Your text is still here."],
])("US-027 AC4 a refused post keeps the text (%#)", async (response, message) => {
  signInAs();
  route({
    "/api/v1/users/ann": () => json(200, profile(true)),
    "POST /api/v1/posts": () => response.clone(),
  });
  renderApp("/u/ann/posts");

  await userEvent.type(await screen.findByLabelText("What are you listening to?"), "Keep me");
  await userEvent.click(screen.getByRole("button", { name: "Post" }));

  expect(await screen.findByText(new RegExp(message.replace(/[.?]/g, "\\$&")))).toBeInTheDocument();
  expect(screen.getByLabelText("What are you listening to?")).toHaveValue("Keep me");
});

test.each([
  ["another user", ann],
  ["an admin who isn't the author", admin],
])("US-028 AC3 %s gets no edit or delete", async (_who, user) => {
  signInAs(user);
  route({ "/api/v1/posts/post-1": () => json(200, post()) });
  renderApp("/posts/post-1");

  expect(await screen.findByText("Spinning this all week")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Edit post" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete post" })).toBeNull();
});

test("US-028 AC3 another user's edit page explains the permission", async () => {
  signInAs();
  route({ "/api/v1/posts/post-1": () => json(200, post()) });
  renderApp("/posts/post-1/edit");

  expect(await screen.findByRole("alert")).toHaveTextContent("Only the author can edit a post.");
});

test("US-028 AC1 the author edits the text and removes the album", async () => {
  signInAs();
  let current: Record<string, unknown> = post({ author: annAuthor });
  route({
    "GET /api/v1/posts/post-1": () => json(200, current),
    "PATCH /api/v1/posts/post-1": (call) => {
      const body = JSON.parse(call.body ?? "{}") as { body: string };
      current = { ...current, body: body.body, album: null, edited: true };
      return json(200, current);
    },
  });
  const { router } = renderApp("/posts/post-1/edit");

  const field = await screen.findByLabelText("Post");
  await userEvent.clear(field);
  await userEvent.type(field, "Second thoughts");
  await userEvent.click(screen.getByRole("button", { name: /Remove album/ }));
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/posts/post-1");
  });
  expect(
    JSON.parse(callsTo("/api/v1/posts/post-1").find((c) => c.method === "PATCH")?.body ?? "{}"),
  ).toEqual({
    body: "Second thoughts",
    album_id: null,
  });
  expect(await screen.findByText(/edited/)).toBeInTheDocument();
});

test("US-028 AC4 an edit refused because the post was hidden keeps the text", async () => {
  signInAs();
  route({
    "GET /api/v1/posts/post-1": () => json(200, post({ author: annAuthor })),
    "PATCH /api/v1/posts/post-1": () => json(409, { code: "content_hidden", status: 409 }),
  });
  renderApp("/posts/post-1/edit");

  await userEvent.type(await screen.findByLabelText("Post"), "!");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByText(/A moderator hid this post/)).toBeInTheDocument();
  expect(screen.getByLabelText("Post")).toHaveValue("Spinning this all week!");
});

test("US-029 AC3 the author sees their hidden post with a banner and can only delete it", async () => {
  signInAs();
  route({
    "GET /api/v1/posts/post-1": () =>
      json(200, post({ author: annAuthor, hidden: true, hidden_reason: "Spam" })),
    "DELETE /api/v1/posts/post-1": () => new Response(null, { status: 204 }),
    "/api/v1/users/ann": () => json(200, profile(true)),
  });
  const { router } = renderApp("/posts/post-1");

  expect(await screen.findByRole("note")).toHaveTextContent("Hidden by a moderator: Spam");
  expect(screen.queryByRole("link", { name: "Edit post" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Delete post" }));
  await userEvent.click(
    within(screen.getByRole("group", { name: "Confirm deletion" })).getByRole("button", {
      name: "Delete",
    }),
  );

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/u/ann/posts");
  });
});

test("US-029 AC3 an unavailable post is a 404 page", async () => {
  serve(() => json(404, { code: "not_found", status: 404 }));
  renderApp("/posts/gone");

  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

test("US-029 AC2 visitors see the Posts tab without a composer", async () => {
  route({
    "/api/v1/users/ann": () => json(200, profile(false)),
    "/api/v1/users/ann/posts": () =>
      json(200, { items: [post({ author: annAuthor, album: null })], next_cursor: null }),
  });
  renderApp("/u/ann/posts");

  expect(await screen.findByText("Spinning this all week")).toBeInTheDocument();
  expect(screen.queryByLabelText("What are you listening to?")).toBeNull();
  expect(screen.getByRole("link", { name: /0 comments/ })).toHaveAttribute("href", "/posts/post-1");
});
