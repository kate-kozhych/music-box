import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { setAccessToken } from "@/api/tokenStore";
import { albumSummary } from "@/test/catalog";
import { bobAuthor } from "@/test/content";
import { callsTo, json, jwt, serve } from "@/test/http";
import { ann, renderApp, resetSession, signIn } from "@/test/renderApp";

function item(id: string, verb: string, extra: Record<string, unknown> = {}) {
  const types: Record<string, string> = {
    POST: "post",
    REVIEW: "review",
    RATING: "rating",
    DIARY: "diary_entry",
  };
  return {
    id,
    verb,
    actor: bobAuthor,
    album: albumSummary(),
    rating: verb === "POST" ? null : 4,
    created_at: "2026-11-30T09:00:00Z",
    like_count: 1,
    comment_count: 2,
    liked_by_me: false,
    object: { id: `${id}-object`, type: types[verb], excerpt: `${verb} text`, edited: false },
    ...extra,
  };
}

function signInAs() {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
}

beforeEach(() => {
  resetSession();
});

test("US-030 AC5 every feed variant renders from the item alone with its own link", async () => {
  signInAs();
  serve((call) =>
    call.url === "/api/v1/feed"
      ? json(200, {
          items: [
            item("1", "POST"),
            item("2", "REVIEW"),
            item("3", "RATING", {
              object: { id: "r", type: "rating", excerpt: "", edited: false },
            }),
            item("4", "DIARY"),
          ],
          next_cursor: null,
        })
      : json(404),
  );
  renderApp("/feed");

  const cards = await screen.findAllByRole("article");
  expect(cards).toHaveLength(4);
  expect(within(cards[0] as HTMLElement).getByRole("link", { name: /2 comments/ })).toHaveAttribute(
    "href",
    "/posts/1-object",
  );
  expect(
    within(cards[1] as HTMLElement).getByRole("button", { name: /Like Bob's review/ }),
  ).toBeInTheDocument();
  expect(within(cards[1] as HTMLElement).getByRole("link", { name: /2 comments/ })).toHaveAttribute(
    "href",
    "/reviews/2-object",
  );
  expect(cards[2]).toHaveTextContent(/Bob rated Windowlicker/);
  expect(within(cards[2] as HTMLElement).getByRole("link", { name: /Open album/ })).toHaveAttribute(
    "href",
    "/albums/album-1",
  );
  expect(within(cards[2] as HTMLElement).queryByRole("button", { name: /Like/ })).toBeNull();
  expect(within(cards[3] as HTMLElement).getByRole("link", { name: /Open entry/ })).toHaveAttribute(
    "href",
    "/diary/4-object",
  );
  expect(callsTo("/api/v1/feed")).toHaveLength(1);
});

test("US-030 AC2 pages load by cursor and an item repeated across pages is shown once", async () => {
  signInAs();
  serve((call) =>
    call.query.get("cursor") === "page-2"
      ? json(200, { items: [item("b", "POST"), item("c", "POST")], next_cursor: null })
      : json(200, { items: [item("a", "POST"), item("b", "POST")], next_cursor: "page-2" }),
  );
  renderApp("/feed");

  expect(await screen.findAllByRole("article")).toHaveLength(2);
  await userEvent.click(screen.getByRole("button", { name: "Show older activity" }));

  await waitFor(() => {
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });
  expect(screen.queryByRole("button", { name: "Show older activity" })).toBeNull();
});

test("US-030 AC8 an empty home feed points to search and explore", async () => {
  signInAs();
  serve(() => json(200, { items: [], next_cursor: null }));
  renderApp("/feed");

  expect(await screen.findByText("Your feed is empty")).toBeInTheDocument();
  expect(
    within(screen.getByRole("region", { name: "Activity" })).getByRole("link", { name: "Explore" }),
  ).toHaveAttribute("href", "/explore");
  expect(screen.getByRole("link", { name: "Search albums" })).toHaveAttribute("href", "/search");
});

test("US-031 AC2 explore filters by type and restarts paging", async () => {
  serve((call) =>
    json(200, {
      items: [
        item(
          `${call.query.get("type") ?? "all"}-1`,
          call.query.get("type") === "diary" ? "DIARY" : "POST",
        ),
      ],
      next_cursor: "more",
    }),
  );
  const { router } = renderApp("/explore");

  expect(await screen.findAllByRole("article")).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: "Show older activity" }));
  await userEvent.click(screen.getByRole("link", { name: "Listens" }));

  await waitFor(() => {
    expect(router.state.location.search).toBe("?type=diary");
  });
  await waitFor(() => {
    expect(callsTo("/api/v1/feed/explore").at(-1)?.query.get("type")).toBe("diary");
  });
  expect(callsTo("/api/v1/feed/explore").at(-1)?.query.get("cursor")).toBeNull();
  expect(screen.getByRole("link", { name: "Listens" })).toHaveAttribute("aria-current", "page");
});

test("US-031 AC3 guests read explore and are asked to log in to like", async () => {
  serve(() => json(200, { items: [item("1", "POST")], next_cursor: null }));
  renderApp("/explore");

  expect(await screen.findByRole("link", { name: /log in to like Bob's post/ })).toHaveAttribute(
    "href",
    "/login?next=%2Fexplore",
  );
});

test("signing out leaves the home feed for explore without reusing the private page", async () => {
  signInAs();
  serve((call) =>
    call.url === "/api/v1/feed"
      ? json(200, {
          items: [
            item("home-1", "DIARY", {
              object: { id: "d", type: "diary_entry", excerpt: "Followed listen", edited: false },
            }),
          ],
          next_cursor: null,
        })
      : json(200, { items: [item("public-1", "POST")], next_cursor: null }),
  );
  const { router } = renderApp("/feed");
  expect(await screen.findByText("Followed listen")).toBeInTheDocument();

  act(() => {
    endSession();
  });

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/explore");
  });
  expect(await screen.findByText("POST text")).toBeInTheDocument();
  expect(screen.queryByText("Followed listen")).toBeNull();
  expect(callsTo("/api/v1/feed/explore").every((call) => call.authorization === null)).toBe(true);
});
