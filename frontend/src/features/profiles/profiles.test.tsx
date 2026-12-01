import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { callsTo, json, serve } from "@/test/http";
import { ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const counts = { followers: 1, following: 2, reviews: 3, diary_entries: 4, ratings: 5, posts: 6 };

function profile(viewer: { follows: boolean | null; is_self: boolean }, extra = {}) {
  return {
    user_id: "user-bob",
    username: "bob",
    display_name: "Bob Listener",
    bio: "<b>Shoegaze</b> and jazz.",
    avatar_url: null,
    joined_at: "2026-10-01T12:00:00Z",
    counts,
    favourites: { albums: [], artists: [] },
    viewer,
    ...extra,
  };
}

function follower(index: number) {
  return {
    followed_at: "2026-11-01T00:00:00Z",
    viewer_follows: index === 0 ? true : false,
    user: {
      user_id: `u${index}`,
      username: `fan${index}`,
      display_name: `Fan ${index}`,
      avatar_url: null,
    },
  };
}

function api(viewer: { follows: boolean | null; is_self: boolean }) {
  let follows = viewer.follows;
  serve((call) => {
    if (call.url === "/api/v1/users/bob") {
      return json(200, profile({ ...viewer, follows }));
    }
    if (call.url === "/api/v1/users/bob/follow") {
      follows = call.method === "PUT";
      return new Response(null, { status: 204 });
    }
    if (call.url === "/api/v1/users/bob/followers") {
      return json(200, { items: [follower(0), follower(1)], next_cursor: "page-2" });
    }
    if (call.url === "/api/v1/users/bob/reviews") {
      return json(200, { items: [], next_cursor: null });
    }
    if (call.url === "/api/v1/users/bob/following") {
      return json(200, { items: [], next_cursor: null });
    }
    return json(404, { code: "not_found", status: 404 });
  });
}

beforeEach(() => {
  resetSession();
});

test("US-004 guests see a public profile with live counts and plain-text bio", async () => {
  api({ follows: null, is_self: false });
  renderApp("/u/bob");

  expect(
    await screen.findByRole("heading", { level: 1, name: "Bob Listener" }),
  ).toBeInTheDocument();
  expect(screen.getByText("<b>Shoegaze</b> and jazz.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Log in to follow" })).toHaveAttribute(
    "href",
    "/login?next=%2Fu%2Fbob",
  );
  const tabs = screen.getByRole("navigation", { name: "Profile sections" });
  expect(within(tabs).getByRole("link", { name: /6\s*Posts/ })).toBeInTheDocument();
  expect(await screen.findByText("No reviews yet")).toBeInTheDocument();
});

test("US-004 AC3 an unknown or blocked profile is a 404 page", async () => {
  serve(() => json(404, { code: "not_found", status: 404 }));
  renderApp("/u/ghost");

  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

test("P02 Admins see a blocked profile marked as blocked", async () => {
  serve(() => json(200, profile({ follows: false, is_self: false }, { status: "blocked" })));
  signIn({ ...ann, role: "ADMIN" });
  renderApp("/u/bob");

  expect(await screen.findByText("Blocked")).toBeInTheDocument();
});

test("US-010 following and unfollowing update the profile", async () => {
  signIn(ann);
  api({ follows: false, is_self: false });
  renderApp("/u/bob");

  await userEvent.click(await screen.findByRole("button", { name: "Follow Bob Listener" }));
  expect(await screen.findByRole("button", { name: "Unfollow Bob Listener" })).toHaveTextContent(
    "Following",
  );
  await userEvent.click(screen.getByRole("button", { name: "Unfollow Bob Listener" }));

  expect(await screen.findByRole("button", { name: "Follow Bob Listener" })).toBeInTheDocument();
  expect(callsTo("/api/v1/users/bob/follow").map((call) => call.method)).toEqual(["PUT", "DELETE"]);
});

test("US-010 my own profile offers editing instead of following", async () => {
  signIn({ ...ann, username: "bob" });
  api({ follows: null, is_self: true });
  renderApp("/u/bob");

  expect(await screen.findByRole("link", { name: "Edit profile" })).toHaveAttribute(
    "href",
    "/settings",
  );
  expect(screen.queryByRole("button", { name: /Follow/ })).toBeNull();
});

test("US-011 followers are listed with follow state and load more by cursor", async () => {
  signIn(ann);
  serve((call) => {
    if (call.url === "/api/v1/users/bob") {
      return json(200, profile({ follows: false, is_self: false }));
    }
    return call.query.get("cursor") === "page-2"
      ? json(200, { items: [follower(2)], next_cursor: null })
      : json(200, { items: [follower(0), follower(1)], next_cursor: "page-2" });
  });
  renderApp("/u/bob/followers");

  expect(await screen.findByRole("link", { name: "Fan 0" })).toHaveAttribute("href", "/u/fan0");
  expect(screen.getByRole("button", { name: "Unfollow Fan 0" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Follow Fan 1" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Show more" }));

  expect(await screen.findByRole("link", { name: "Fan 2" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  expect(callsTo("/api/v1/users/bob/followers").map((call) => call.query.get("cursor"))).toEqual([
    null,
    "page-2",
  ]);
});

test("US-011 an empty following list explains itself", async () => {
  api({ follows: null, is_self: false });
  renderApp("/u/bob/following");

  expect(await screen.findByText("Not following anyone yet")).toBeInTheDocument();
});

test("unknown profile sections are a 404", () => {
  api({ follows: null, is_self: false });
  renderApp("/u/bob/favourites");

  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

test("guests keep the profile route after following the login prompt", async () => {
  api({ follows: null, is_self: false });
  const { router } = renderApp("/u/bob/followers");

  await userEvent.click(await screen.findByRole("link", { name: "Log in to follow" }));

  await waitFor(() => {
    expect(new URLSearchParams(router.state.location.search).get("next")).toBe("/u/bob/followers");
  });
});

test("US-010 AC5 following an account that disappeared explains why", async () => {
  signIn(ann);
  serve((call) =>
    call.url === "/api/v1/users/bob"
      ? json(200, profile({ follows: false, is_self: false }))
      : call.url === "/api/v1/users/bob/reviews"
        ? json(200, { items: [], next_cursor: null })
        : json(404, { code: "not_found", status: 404 }),
  );
  renderApp("/u/bob");

  await userEvent.click(await screen.findByRole("button", { name: "Follow Bob Listener" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This account is no longer available.",
  );
});

test("US-011 AC2 my own entry in a list has no follow button", async () => {
  signIn({ ...ann, username: "fan1" });
  serve((call) =>
    call.url === "/api/v1/users/bob"
      ? json(200, profile({ follows: false, is_self: false }))
      : json(200, {
          items: [follower(0), { ...follower(1), viewer_follows: null }],
          next_cursor: null,
        }),
  );
  renderApp("/u/bob/followers");

  expect(await screen.findByRole("link", { name: "Fan 1" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Fan 1/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Unfollow Fan 0" })).toBeInTheDocument();
});

test("the selected profile tab is marked as the current page", async () => {
  api({ follows: null, is_self: false });
  renderApp("/u/bob/following");

  expect(await screen.findByRole("link", { name: /Following/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
