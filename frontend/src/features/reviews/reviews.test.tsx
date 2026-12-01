import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { setAccessToken } from "@/api/tokenStore";
import { albumDetail, albumSummary } from "@/test/catalog";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { admin, ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const bob = { user_id: "user-bob", username: "bob", display_name: "Bob", avatar_url: null };
const annAuthor = {
  user_id: ann.id,
  username: ann.username,
  display_name: ann.display_name,
  avatar_url: null,
};

function review(extra: Record<string, unknown> = {}) {
  return {
    id: "review-1",
    album: albumSummary(),
    author: bob,
    body: "Glitchy and gorgeous",
    rating: 4.5,
    created_at: "2026-11-01T10:00:00Z",
    edited: false,
    edited_at: null,
    hidden: false,
    hidden_reason: null,
    truncated: false,
    like_count: 2,
    comment_count: 1,
    liked_by_me: false,
    ...extra,
  };
}

function route(handlers: Record<string, (call: RecordedCall) => Response | Promise<Response>>) {
  serve((call) => {
    const key = `${call.method} ${call.url}`;
    const handler = handlers[key] ?? handlers[call.url];
    return handler === undefined ? json(404, { code: "not_found", status: 404 }) : handler(call);
  });
}

function signInAs(user: typeof ann) {
  signIn(user);
  setAccessToken(jwt(user.id), 900);
}

beforeEach(() => {
  resetSession();
});

test("US-022 guests read all reviews, switch sort and load more by cursor", async () => {
  route({
    "/api/v1/albums/album-1": () => json(200, albumDetail()),
    "/api/v1/albums/album-1/reviews": (call) =>
      call.query.get("cursor") === "next"
        ? json(200, { items: [review({ id: "review-2", body: "Second page" })], next_cursor: null })
        : json(200, { items: [review()], next_cursor: "next" }),
  });
  const { router } = renderApp("/albums/album-1/reviews");

  expect(await screen.findByText("Glitchy and gorgeous")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /2 likes — log in to like Bob's review/ }),
  ).toHaveAttribute("href", "/login?next=%2Falbums%2Falbum-1%2Freviews");
  expect(screen.getByText("1 comment")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Show more reviews" }));
  expect(await screen.findByText("Second page")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("link", { name: "Most liked" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?sort=popular");
  });
  await waitFor(() => {
    expect(callsTo("/api/v1/albums/album-1/reviews").at(-1)?.query.get("sort")).toBe("popular");
  });
  expect(screen.getByRole("link", { name: "Most liked" })).toHaveAttribute("aria-current", "page");
});

test("US-022 AC1 long reviews are truncated with a Read more link to the full text", async () => {
  route({
    "/api/v1/albums/album-1": () => json(200, albumDetail()),
    "/api/v1/albums/album-1/reviews": () =>
      json(200, {
        items: [review({ truncated: true, body: "Start of a long review" })],
        next_cursor: null,
      }),
    "/api/v1/reviews/review-1": () =>
      json(200, review({ body: "Start of a long review and the rest" })),
  });
  renderApp("/albums/album-1/reviews");

  expect(await screen.findByText("Start of a long review…")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: /Read more/ }));

  expect(await screen.findByText("Start of a long review and the rest")).toBeInTheDocument();
});

test("US-020 AC6 guests who want to write are sent to login and back", async () => {
  route({ "/api/v1/albums/album-1": () => json(200, albumDetail()) });
  const { router } = renderApp("/albums/album-1");

  await userEvent.click(await screen.findByRole("link", { name: "Write the first review" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/login");
  });
  expect(new URLSearchParams(router.state.location.search).get("next")).toBe(
    "/albums/album-1/write",
  );
});

test("US-020 AC2 a review with a rating is published and opened", async () => {
  signInAs(ann);
  route({
    "/api/v1/albums/album-1": () => json(200, albumDetail()),
    "POST /api/v1/albums/album-1/reviews": () =>
      json(201, review({ id: "review-9", author: annAuthor, rating: 4 })),
    "/api/v1/reviews/review-9": () =>
      json(200, review({ id: "review-9", author: annAuthor, rating: 4 })),
  });
  const { router } = renderApp("/albums/album-1/write");

  await userEvent.type(await screen.findByLabelText("Review"), "Line one{enter}Line two");
  await userEvent.click(screen.getByRole("radio", { name: "4.0 stars" }));
  await userEvent.click(screen.getByRole("button", { name: "Publish review" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/reviews/review-9");
  });
  expect(JSON.parse(callsTo("/api/v1/albums/album-1/reviews")[0]?.body ?? "{}")).toEqual({
    body: "Line one\nLine two",
    rating: 4,
  });
});

test("US-020 AC3 keeping the current rating sends no rating", async () => {
  signInAs(ann);
  route({
    "/api/v1/albums/album-1": () =>
      json(200, albumDetail({ viewer: { rating: 3, review_id: null, diary_count: 0 } })),
    "POST /api/v1/albums/album-1/reviews": () =>
      json(201, review({ id: "review-9", author: annAuthor })),
    "/api/v1/reviews/review-9": () => json(200, review({ id: "review-9", author: annAuthor })),
  });
  renderApp("/albums/album-1/write");

  expect(await screen.findByText(/Your album rating is 3.0/)).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Keep my rating" })).toBeChecked();
  await userEvent.type(screen.getByLabelText("Review"), "Still good");
  await userEvent.click(screen.getByRole("button", { name: "Publish review" }));

  await waitFor(() => {
    expect(callsTo("/api/v1/albums/album-1/reviews")).toHaveLength(1);
  });
  expect(JSON.parse(callsTo("/api/v1/albums/album-1/reviews")[0]?.body ?? "{}")).toEqual({
    body: "Still good",
    rating: null,
  });
});

test("US-020 AC4 an existing review is linked instead of overwritten", async () => {
  signInAs(ann);
  let fetches = 0;
  route({
    "/api/v1/albums/album-1": () => {
      fetches += 1;
      return json(
        200,
        albumDetail({
          viewer: { rating: null, review_id: fetches > 1 ? "review-7" : null, diary_count: 0 },
        }),
      );
    },
    "POST /api/v1/albums/album-1/reviews": () => json(409, { code: "review_exists", status: 409 }),
  });
  renderApp("/albums/album-1/write");

  await userEvent.type(await screen.findByLabelText("Review"), "Again");
  await userEvent.click(screen.getByRole("button", { name: "Publish review" }));

  expect(await screen.findByText("You already reviewed this album")).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Open your review" })).toHaveAttribute(
    "href",
    "/reviews/review-7",
  );
  expect(callsTo("/api/v1/reviews/review-7")).toHaveLength(0);
});

test("US-020 AC5 empty and over-long reviews are refused before sending; emoji count once", async () => {
  signInAs(ann);
  route({ "/api/v1/albums/album-1": () => json(200, albumDetail()) });
  renderApp("/albums/album-1/write");

  await userEvent.click(await screen.findByRole("button", { name: "Publish review" }));
  expect(screen.getByLabelText("Review")).toHaveAccessibleDescription(/Write something/);

  const field = screen.getByLabelText("Review");
  await userEvent.click(field);
  await userEvent.paste("🎵".repeat(5000));
  expect(screen.getByText(/^5000\/5000 characters/)).toBeInTheDocument();
  await userEvent.paste("x");
  await userEvent.click(screen.getByRole("button", { name: "Publish review" }));

  expect(await screen.findByText("Use at most 5000 characters.")).toBeInTheDocument();
  expect(callsTo("/api/v1/albums/album-1/reviews")).toHaveLength(0);
});

test.each([
  ["a guest", null],
  ["another user", ann],
  ["an admin who isn't the author", admin],
])("US-021 AC3/AC4 %s gets no edit or delete actions", async (_who, user) => {
  if (user !== null) {
    signInAs(user);
  }
  route({ "/api/v1/reviews/review-1": () => json(200, review()) });
  renderApp("/reviews/review-1");

  expect(await screen.findByText("Glitchy and gorgeous")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Edit review" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete review" })).toBeNull();
});

test("US-021 AC3 another user's edit page explains the permission", async () => {
  signInAs(ann);
  route({ "/api/v1/reviews/review-1": () => json(200, review()) });
  renderApp("/reviews/review-1/edit");

  expect(await screen.findByRole("alert")).toHaveTextContent("Only the author can edit a review.");
  expect(screen.queryByLabelText("Review")).toBeNull();
});

test("US-021 AC1 the author edits the text", async () => {
  signInAs(ann);
  let body = "First take";
  route({
    "GET /api/v1/reviews/review-1": () => json(200, review({ author: annAuthor, body })),
    "PATCH /api/v1/reviews/review-1": (call) => {
      body = (JSON.parse(call.body ?? "{}") as { body: string }).body;
      return json(200, review({ author: annAuthor, body, edited: true }));
    },
  });
  const { router } = renderApp("/reviews/review-1");

  await userEvent.click(await screen.findByRole("link", { name: "Edit review" }));
  const field = await screen.findByLabelText("Review");
  await userEvent.clear(field);
  await userEvent.type(field, "Second take");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/reviews/review-1");
  });
  expect(await screen.findByText("Second take")).toBeInTheDocument();
});

test("US-021 AC6 a hidden review shows its banner and can be deleted but not edited", async () => {
  signInAs(ann);
  route({
    "GET /api/v1/reviews/review-1": () =>
      json(200, review({ author: annAuthor, hidden: true, hidden_reason: "Spoilers" })),
    "DELETE /api/v1/reviews/review-1": () => new Response(null, { status: 204 }),
    "/api/v1/albums/album-1": () => json(200, albumDetail()),
  });
  const { router } = renderApp("/reviews/review-1");

  expect(await screen.findByRole("note")).toHaveTextContent("Hidden by a moderator: Spoilers");
  expect(screen.queryByRole("link", { name: "Edit review" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Delete review" }));
  const confirm = screen.getByRole("group", { name: "Confirm deletion" });
  expect(confirm).toHaveTextContent("Your album rating stays.");
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/albums/album-1");
  });
  expect(callsTo("/api/v1/albums/album-1/rating")).toHaveLength(0);
});

test("US-021 AC6 an edit refused because the review was hidden is explained", async () => {
  signInAs(ann);
  route({
    "GET /api/v1/reviews/review-1": () => json(200, review({ author: annAuthor })),
    "PATCH /api/v1/reviews/review-1": () => json(409, { code: "content_hidden", status: 409 }),
  });
  renderApp("/reviews/review-1/edit");

  await userEvent.type(await screen.findByLabelText("Review"), " more");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByText(/A moderator hid/)).toBeInTheDocument();
});

test("the profile Reviews tab lists reviews with their albums", async () => {
  route({
    "/api/v1/users/bob": () =>
      json(200, {
        user_id: "user-bob",
        username: "bob",
        display_name: "Bob",
        bio: "",
        avatar_url: null,
        joined_at: "2026-10-01T00:00:00Z",
        counts: { followers: 0, following: 0, reviews: 1, diary_entries: 0, ratings: 1, posts: 0 },
        favourites: { albums: [], artists: [] },
        viewer: { follows: null, is_self: false },
      }),
    "/api/v1/users/bob/reviews": () => json(200, { items: [review()], next_cursor: null }),
  });
  renderApp("/u/bob/reviews");

  expect(await screen.findByRole("link", { name: /Windowlicker/ })).toHaveAttribute(
    "href",
    "/albums/album-1",
  );
  expect(screen.getByText("Glitchy and gorgeous")).toBeInTheDocument();
});

test("R04 an admin reading someone else's hidden review sees the banner without author actions", async () => {
  signInAs(admin);
  route({
    "/api/v1/reviews/review-1": () =>
      json(200, review({ hidden: true, hidden_reason: "Spoilers" })),
  });
  renderApp("/reviews/review-1");

  expect(await screen.findByRole("note")).toHaveTextContent(
    "Hidden by a moderator: Spoilers. Only its author and admins can see it.",
  );
  expect(screen.queryByRole("link", { name: "Edit review" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete review" })).toBeNull();
});
