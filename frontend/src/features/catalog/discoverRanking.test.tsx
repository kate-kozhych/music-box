import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { attribution } from "@/test/catalog";
import { callsTo, json, serve } from "@/test/http";
import { renderApp, resetSession } from "@/test/renderApp";

function card(index: number, average: number | null, count: number) {
  return {
    id: `album-${index}`,
    mbid: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `Album ${index}`,
    artist_credit: "Burial",
    year: 2006,
    type: "ALBUM",
    cover_url: null,
    average,
    rating_count: count,
  };
}

function page(items: unknown[], extra = {}) {
  return { items, page: 1, size: 24, total: items.length, attribution, ...extra };
}

function serveBySort() {
  serve((call) =>
    call.query.get("sort") === "top_rated"
      ? json(
          200,
          page([card(1, 5, 1), card(2, 4.5, 40)], {
            page: Number(call.query.get("page") ?? 1),
            total: 30,
          }),
        )
      : json(200, page([card(2, 4.5, 40), card(1, 5, 1)])),
  );
}

beforeEach(() => {
  resetSession();
});

test("Discover defaults to the popular ranking", async () => {
  serveBySort();
  renderApp("/");

  expect(await screen.findByRole("heading", { name: "Popular on musicbox" })).toBeInTheDocument();
  const tabs = screen.getByRole("navigation", { name: "Rank albums by" });
  expect(within(tabs).getByRole("link", { name: "Popular" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(callsTo("/api/v1/discover/albums")[0]?.query.get("sort")).toBe("popular");
});

test("Discover switches to top rated through the URL and back", async () => {
  serveBySort();
  const { router } = renderApp("/");
  const tabs = await screen.findByRole("navigation", { name: "Rank albums by" });

  await userEvent.click(within(tabs).getByRole("link", { name: "Top rated" }));

  expect(await screen.findByRole("heading", { name: "Top rated on musicbox" })).toBeInTheDocument();
  expect(router.state.location.search).toBe("?sort=top_rated");
  expect(screen.getByText(/simple average/)).toBeInTheDocument();
  const grid = await screen.findByRole("list", { name: "Top rated albums" });
  expect(
    within(grid)
      .getAllByRole("link")
      .map((link) => link.querySelector("h3")?.textContent),
  ).toEqual(["Album 1", "Album 2"]);
  expect(within(tabs).getByRole("link", { name: "Top rated" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await userEvent.click(within(tabs).getByRole("link", { name: "Popular" }));

  expect(await screen.findByRole("heading", { name: "Popular on musicbox" })).toBeInTheDocument();
  expect(router.state.location.search).toBe("");
  expect(
    callsTo("/api/v1/discover/albums")
      .slice(0, 2)
      .map((call) => call.query.get("sort")),
  ).toEqual(["popular", "top_rated"]);
});

test("Discover top rated pages keep the ranking in the URL", async () => {
  serveBySort();
  const { router } = renderApp("/?sort=top_rated&page=1");

  expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Next →" }));

  expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
  expect(new URLSearchParams(router.state.location.search).get("sort")).toBe("top_rated");
  expect(callsTo("/api/v1/discover/albums").at(-1)?.query.get("page")).toBe("2");
  expect(callsTo("/api/v1/discover/albums").at(-1)?.query.get("sort")).toBe("top_rated");
});

test("Discover top rated without any ratings says so", async () => {
  serve(() => json(200, page([])));
  renderApp("/?sort=top_rated");

  expect(await screen.findByText("No rated albums yet")).toBeInTheDocument();
});

test("Discover top rated past the last page links back to its first page", async () => {
  serve(() => json(200, page([], { page: 9, total: 3 })));
  renderApp("/?sort=top_rated&page=9");

  expect(await screen.findByText("No albums on this page")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to the first page" })).toHaveAttribute(
    "href",
    "/?sort=top_rated",
  );
});
