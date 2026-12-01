import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { setAccessToken } from "@/api/tokenStore";
import { bobAuthor, comment, post } from "@/test/content";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const LIKE = "/api/v1/posts/post-1/like";
const COMMENTS = "/api/v1/posts/post-1/comments";
const annAuthor = { user_id: ann.id, username: "ann", display_name: "Ann", avatar_url: null };

type Handlers = Record<string, (call: RecordedCall) => Response | Promise<Response>>;

function route(handlers: Handlers) {
  serve((call) => {
    const handler = handlers[`${call.method} ${call.url}`] ?? handlers[call.url];
    return handler === undefined ? json(404, { code: "not_found", status: 404 }) : handler(call);
  });
}

function likeServer(server: { liked: boolean; count: number }, likeHandler?: Handlers[string]) {
  const apply = (call: RecordedCall) => {
    const liked = call.method === "PUT";
    if (liked !== server.liked) {
      server.count += liked ? 1 : -1;
    }
    server.liked = liked;
    return new Response(null, { status: 204 });
  };
  route({
    "/api/v1/posts/post-1": () =>
      json(200, post({ liked_by_me: server.liked, like_count: server.count })),
    [COMMENTS]: () => json(200, { items: [], next_cursor: null }),
    [LIKE]: likeHandler ?? apply,
  });
}

function likeButton() {
  return screen.getByRole("button", { name: /Like Bob's post/ });
}

function signInAs(user = ann) {
  signIn(user);
  setAccessToken(jwt(user.id), 900);
}

beforeEach(() => {
  resetSession();
});

test("US-032 AC6 a like shows at once and settles on the server count", async () => {
  signInAs();
  likeServer({ liked: false, count: 2 });
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: /Like Bob's post, 2 likes/ }));

  expect(likeButton()).toHaveAttribute("aria-pressed", "true");
  expect(likeButton()).toHaveTextContent("3 likes");
  expect(callsTo(LIKE).map((call) => call.method)).toEqual(["PUT"]);
  expect(await screen.findByText("Liked")).toBeInTheDocument();
  expect(likeButton()).toHaveTextContent("3 likes");
});

test("US-032 AC6 a failed like rolls back and is announced", async () => {
  signInAs();
  likeServer({ liked: false, count: 2 }, () => json(500, { code: "internal_error", status: 500 }));
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: /Like Bob's post/ }));

  expect(await screen.findByText("Couldn't update your like. Try again.")).toBeInTheDocument();
  expect(likeButton()).toHaveAttribute("aria-pressed", "false");
  expect(likeButton()).toHaveTextContent("2 likes");
});

test("rapid like, unlike, like sends one request and never double-counts", async () => {
  signInAs();
  const server = { liked: false, count: 2 };
  let release: () => void = () => {};
  likeServer(server, (call) => {
    return new Promise((resolve) => {
      release = () => {
        server.liked = call.method === "PUT";
        server.count = 3;
        resolve(new Response(null, { status: 204 }));
      };
    });
  });
  renderApp("/posts/post-1");

  const button = await screen.findByRole("button", { name: /Like Bob's post/ });
  fireEvent.click(button);
  fireEvent.click(button);
  fireEvent.click(button);
  expect(button).toHaveTextContent("3 likes");
  await waitFor(() => {
    expect(callsTo(LIKE)).toHaveLength(1);
  });
  await act(async () => {
    release();
    await Promise.resolve();
  });

  await waitFor(() => {
    expect(callsTo(LIKE)).toHaveLength(1);
  });
  expect(server).toEqual({ liked: true, count: 3 });
  await waitFor(() => {
    expect(likeButton()).toHaveTextContent("3 likes");
  });
  expect(likeButton()).toHaveAttribute("aria-pressed", "true");
});

test("US-032 AC4 liking something that disappeared explains why", async () => {
  signInAs();
  likeServer({ liked: false, count: 2 }, () => json(404, { code: "not_found", status: 404 }));
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: /Like Bob's post/ }));

  expect(await screen.findByText("This is no longer available.")).toBeInTheDocument();
  expect(likeButton()).toBeDisabled();
});

test("a like answered after sign-out isn't applied to the next visitor", async () => {
  signInAs();
  let release: () => void = () => {};
  likeServer(
    { liked: false, count: 2 },
    () =>
      new Promise((resolve) => {
        release = () => {
          resolve(new Response(null, { status: 204 }));
        };
      }),
  );
  renderApp("/posts/post-1");
  fireEvent.click(await screen.findByRole("button", { name: /Like Bob's post/ }));

  act(() => {
    endSession();
  });
  await act(async () => {
    release();
    await Promise.resolve();
  });

  const guestLike = await screen.findByRole("link", { name: /log in to like Bob's post/ });
  expect(guestLike).toHaveTextContent("2 likes");
});

test("S03/S04 guests read comments and are sent to login to like or comment", async () => {
  route({
    "/api/v1/posts/post-1": () => json(200, post({ comment_count: 1 })),
    [COMMENTS]: () => json(200, { items: [comment(1)], next_cursor: null }),
  });
  renderApp("/posts/post-1");

  expect(await screen.findByText("Comment 1")).toBeInTheDocument();
  const comments = screen.getByRole("region", { name: /Comments/ });
  expect(within(comments).getByRole("link", { name: "Log in" })).toHaveAttribute(
    "href",
    "/login?next=%2Fposts%2Fpost-1",
  );
  expect(screen.queryByLabelText("Add a comment")).toBeNull();
});

test("US-029 AC1 comments load oldest first, page by cursor and show deleted placeholders", async () => {
  route({
    "/api/v1/posts/post-1": () => json(200, post({ comment_count: 3 })),
    [COMMENTS]: (call) =>
      call.query.get("cursor") === "next"
        ? json(200, { items: [comment(3)], next_cursor: null })
        : json(200, {
            items: [comment(1), comment(2, { deleted: true, author: null, body: "" })],
            next_cursor: "next",
          }),
  });
  renderApp("/posts/post-1");

  expect(await screen.findByText("Comment 1")).toBeInTheDocument();
  expect(screen.getByText("[deleted]")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Show more comments" }));

  expect(await screen.findByText("Comment 3")).toBeInTheDocument();
  expect(callsTo(COMMENTS).map((call) => call.query.get("cursor"))).toEqual([null, "next"]);
});

test("US-033 a failed comment keeps the text and a slow one can't be sent twice", async () => {
  signInAs();
  let attempts = 0;
  let release: () => void = () => {};
  route({
    "/api/v1/posts/post-1": () => json(200, post()),
    [`GET ${COMMENTS}`]: () => json(200, { items: [], next_cursor: null }),
    [`POST ${COMMENTS}`]: () => {
      attempts += 1;
      if (attempts === 1) {
        return json(500, { code: "internal_error", status: 500 });
      }
      return new Promise((resolve) => {
        release = () => {
          resolve(json(201, comment(9, { author: annAuthor, body: "Great pick" })));
        };
      });
    },
  });
  renderApp("/posts/post-1");

  await userEvent.type(await screen.findByLabelText("Add a comment"), "Great pick");
  await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
  expect(await screen.findByText(/Your text is still here/)).toBeInTheDocument();
  expect(screen.getByLabelText("Add a comment")).toHaveValue("Great pick");

  fireEvent.submit(screen.getByLabelText("Add a comment").closest("form") as HTMLFormElement);
  fireEvent.submit(screen.getByLabelText("Add a comment").closest("form") as HTMLFormElement);
  await waitFor(() => {
    expect(attempts).toBe(2);
  });
  await act(async () => {
    release();
    await Promise.resolve();
  });

  await waitFor(() => {
    expect(screen.getByLabelText("Add a comment")).toHaveValue("");
  });
  expect(attempts).toBe(2);
});

test("US-033 AC3 commenting on content that disappeared keeps the text", async () => {
  signInAs();
  route({
    "/api/v1/posts/post-1": () => json(200, post()),
    [`GET ${COMMENTS}`]: () => json(200, { items: [], next_cursor: null }),
    [`POST ${COMMENTS}`]: () => json(404, { code: "not_found", status: 404 }),
  });
  renderApp("/posts/post-1");

  await userEvent.type(await screen.findByLabelText("Add a comment"), "Too late");
  await userEvent.click(screen.getByRole("button", { name: "Post comment" }));

  expect(await screen.findByText(/no longer available/)).toBeInTheDocument();
  expect(screen.getByLabelText("Add a comment")).toHaveValue("Too late");
});

test("a new comment beyond the loaded pages is shown with its server id until its page loads", async () => {
  signInAs();
  route({
    "/api/v1/posts/post-1": () => json(200, post({ comment_count: 21 })),
    [`GET ${COMMENTS}`]: () => json(200, { items: [comment(1)], next_cursor: "next" }),
    [`POST ${COMMENTS}`]: () => json(201, comment(42, { author: annAuthor, body: "Mine" })),
  });
  renderApp("/posts/post-1");

  await userEvent.type(await screen.findByLabelText("Add a comment"), "Mine");
  await userEvent.click(screen.getByRole("button", { name: "Post comment" }));

  const mine = await screen.findByRole("list", { name: "Your new comments" });
  expect(within(mine).getByText("Mine")).toBeInTheDocument();
  expect(within(mine).getByRole("button", { name: "Edit your comment" })).toBeInTheDocument();
});

test("S05/S06 only the comment author can edit or delete it", async () => {
  signInAs();
  let comments = [comment(1), comment(2, { author: annAuthor, body: "My take" })];
  route({
    "/api/v1/posts/post-1": () => json(200, post({ comment_count: 2 })),
    [`GET ${COMMENTS}`]: () => json(200, { items: comments, next_cursor: null }),
    "PATCH /api/v1/comments/comment-2": (call) => {
      comments = comments.map((item) =>
        item.id === "comment-2"
          ? {
              ...item,
              body: (JSON.parse(call.body ?? "{}") as { body: string }).body,
              edited: true,
            }
          : item,
      );
      return json(200, comments[1]);
    },
    "DELETE /api/v1/comments/comment-2": () => {
      comments = comments.filter((item) => item.id !== "comment-2");
      return new Response(null, { status: 204 });
    },
  });
  renderApp("/posts/post-1");

  const others = (await screen.findByText("Comment 1")).closest("li") as HTMLElement;
  expect(within(others).queryByRole("button", { name: /Edit/ })).toBeNull();
  expect(within(others).queryByRole("button", { name: "Delete" })).toBeNull();

  const mine = screen.getByText("My take").closest("li") as HTMLElement;
  await userEvent.click(within(mine).getByRole("button", { name: "Edit your comment" }));
  const field = within(mine).getByLabelText("Edit comment");
  await userEvent.clear(field);
  await userEvent.type(field, "Changed my mind");
  await userEvent.click(within(mine).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Changed my mind")).toBeInTheDocument();
  expect(screen.getByText(/edited/)).toBeInTheDocument();

  const edited = screen.getByText("Changed my mind").closest("li") as HTMLElement;
  await userEvent.click(within(edited).getByRole("button", { name: "Delete" }));
  await userEvent.click(
    within(within(edited).getByRole("group")).getByRole("button", { name: "Delete" }),
  );
  await waitFor(() => {
    expect(screen.queryByText("Changed my mind")).toBeNull();
  });
});

test("hidden comments show their banner and can't be edited", async () => {
  signInAs();
  route({
    "/api/v1/posts/post-1": () => json(200, post({ comment_count: 1 })),
    [COMMENTS]: () =>
      json(200, {
        items: [comment(1, { author: annAuthor, hidden: true, hidden_reason: "Off topic" })],
        next_cursor: null,
      }),
  });
  renderApp("/posts/post-1");

  expect(await screen.findByRole("note")).toHaveTextContent("Hidden by a moderator: Off topic");
  expect(screen.queryByRole("button", { name: "Edit your comment" })).toBeNull();
  expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
});

test("review pages wire likes and comments to the review endpoints", async () => {
  signInAs();
  route({
    "/api/v1/reviews/review-1": () =>
      json(200, {
        id: "review-1",
        album: {
          id: "album-1",
          mbid: "m",
          title: "Windowlicker",
          artist_credit: "Aphex Twin",
          year: 1999,
          type: "EP",
          cover_url: null,
        },
        author: bobAuthor,
        body: "Great",
        rating: 4,
        created_at: "2026-11-01T00:00:00Z",
        edited: false,
        edited_at: null,
        hidden: false,
        hidden_reason: null,
        truncated: false,
        like_count: 0,
        comment_count: 0,
        liked_by_me: false,
      }),
    "/api/v1/reviews/review-1/comments": () => json(200, { items: [], next_cursor: null }),
    "/api/v1/reviews/review-1/like": () => new Response(null, { status: 204 }),
  });
  renderApp("/reviews/review-1");

  await userEvent.click(await screen.findByRole("button", { name: /Like Bob's review/ }));

  await waitFor(() => {
    expect(callsTo("/api/v1/reviews/review-1/like").map((call) => call.method)).toEqual(["PUT"]);
  });
  expect(screen.getByLabelText("Add a comment")).toBeInTheDocument();
});

test("a post that disappears while open keeps the page and the typed comment", async () => {
  signInAs();
  let exists = true;
  route({
    "/api/v1/posts/post-1": () =>
      exists ? json(200, post()) : json(404, { code: "not_found", status: 404 }),
    [`GET ${COMMENTS}`]: () =>
      exists
        ? json(200, { items: [], next_cursor: null })
        : json(404, { code: "not_found", status: 404 }),
    [`POST ${COMMENTS}`]: () => json(404, { code: "not_found", status: 404 }),
  });
  renderApp("/posts/post-1");

  await userEvent.type(await screen.findByLabelText("Add a comment"), "Typed before it vanished");
  exists = false;
  await userEvent.click(screen.getByRole("button", { name: "Post comment" }));

  expect(await screen.findByText(/This post was removed or hidden/)).toBeInTheDocument();
  expect(screen.getByLabelText("Add a comment")).toHaveValue("Typed before it vanished");
  expect(screen.queryByRole("heading", { name: "Page not found" })).toBeNull();
});
