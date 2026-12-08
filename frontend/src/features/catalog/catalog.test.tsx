import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { setAccessToken } from "@/api/tokenStore";
import { attribution } from "@/test/catalog";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const MBID = "217ae580-5ebf-4f6c-8d59-f501525c8340";

function searchItem(index: number, extra = {}) {
  return {
    id: `album-${index}`,
    mbid: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `Album ${index}`,
    artist_credit: "Burial",
    year: 2006,
    type: "ALBUM",
    cover_url: null,
    imported: true,
    ...extra,
  };
}

function searchPage(query: string, items: unknown[], extra = {}) {
  return {
    items,
    page: 1,
    size: 20,
    total: items.length,
    external_status: "ok",
    attribution,
    q: query,
    ...extra,
  };
}

function albumDetail(extra = {}) {
  return {
    id: "album-1",
    mbid: MBID,
    title: "Windowlicker",
    artists: [
      {
        id: "artist-1",
        mbid: "65016d2c-b183-405b-91a4-275e6b7b5600",
        name: "Aphex Twin",
        join_phrase: "",
        url: "https://musicbrainz.org/artist/65016d2c-b183-405b-91a4-275e6b7b5600",
      },
    ],
    artist_credit: "Aphex Twin",
    type: "EP",
    secondary_types: [],
    release_date: "1999",
    release_date_precision: "YEAR",
    genres: [{ name: "electronic", slug: "electronic" }],
    cover_url: null,
    cover_url_500: null,
    stats: { average: 3.75, count: 4, distribution: [0, 0, 0, 0, 0, 1, 1, 1, 1, 0] },
    recent_reviews: [
      {
        id: "review-1",
        author: { user_id: "u-bob", username: "bob", display_name: "Bob", avatar_url: null },
        body: "<b>Glitchy</b> and gorgeous",
        rating: 4.5,
        created_at: "2026-11-01T10:00:00Z",
        edited: false,
        hidden: false,
        truncated: true,
        like_count: 2,
        comment_count: 0,
        liked_by_me: false,
      },
    ],
    viewer: { rating: null, review_id: null, diary_count: 0 },
    source: { name: "MusicBrainz", url: `https://musicbrainz.org/release-group/${MBID}` },
    attribution,
    ...extra,
  };
}

beforeEach(() => {
  resetSession();
});

test("Discover pages through the catalog via the URL and shows attribution", async () => {
  serve((call) =>
    json(200, {
      items: [
        { ...searchItem(Number(call.query.get("page") ?? 1)), average: null, rating_count: 0 },
      ],
      page: Number(call.query.get("page") ?? 1),
      size: 24,
      total: 50,
      attribution,
    }),
  );
  const { router } = renderApp("/?page=2");

  expect(await screen.findByRole("heading", { level: 1, name: "Page 2" })).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: /Album 2/ })).toHaveAttribute(
    "href",
    "/albums/album-2",
  );
  expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
  const sources = screen.getByRole("complementary", { name: "Data sources" });
  expect(within(sources).getByRole("link", { name: "MusicBrainz" })).toHaveAttribute(
    "href",
    "https://musicbrainz.org",
  );

  await userEvent.click(screen.getByRole("link", { name: "Next →" }));

  expect(await screen.findByRole("link", { name: /Album 3/ })).toBeInTheDocument();
  expect(router.state.location.search).toBe("?page=3");
  expect(screen.queryByRole("link", { name: "Next →" })).toBeNull();
  expect(callsTo("/api/v1/discover/albums").map((call) => call.query.get("page"))).toEqual([
    "2",
    "3",
  ]);
});

test("US-016 typing is debounced into one URL-driven search", async () => {
  serve((call) => json(200, searchPage(call.query.get("q") ?? "", [searchItem(1)])));
  const { router } = renderApp("/search");

  await userEvent.type(await screen.findByLabelText("Album or artist"), "burial");

  expect(await screen.findByRole("link", { name: /Album 1/ })).toBeInTheDocument();
  expect(new URLSearchParams(router.state.location.search).get("q")).toBe("burial");
  expect(callsTo("/api/v1/albums").map((call) => call.query.get("q"))).toEqual(["burial"]);
});

test("US-016 a slow answer for an older query never replaces newer results", async () => {
  let releaseOld: (() => void) | null = null;
  serve((call: RecordedCall) => {
    const query = call.query.get("q") ?? "";
    if (query === "burial") {
      return new Promise((resolve) => {
        releaseOld = () => {
          resolve(json(200, searchPage(query, [searchItem(1, { title: "Stale result" })])));
        };
      });
    }
    return json(200, searchPage(query, [searchItem(2, { title: "Fresh result" })]));
  });
  const { router } = renderApp("/search?q=burial");
  await waitFor(() => {
    expect(callsTo("/api/v1/albums")).toHaveLength(1);
  });

  await act(async () => {
    await router.navigate("/search?q=boards");
  });
  expect(await screen.findByRole("link", { name: /Fresh result/ })).toBeInTheDocument();
  await act(async () => {
    releaseOld?.();
    await Promise.resolve();
  });

  expect(screen.getByRole("link", { name: /Fresh result/ })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Stale result/ })).toBeNull();
});

test("US-016 pages come from the URL and keep the query", async () => {
  serve((call) =>
    json(
      200,
      searchPage("burial", [searchItem(21)], { page: Number(call.query.get("page")), total: 45 }),
    ),
  );
  renderApp("/search?q=burial&page=2");

  expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
  expect(callsTo("/api/v1/albums")[0]?.query.get("page")).toBe("2");
  expect(screen.getByRole("link", { name: "Next →" })).toHaveAttribute(
    "href",
    "/search?q=burial&page=3",
  );
  expect(screen.getByRole("link", { name: "← Previous" })).toHaveAttribute(
    "href",
    "/search?q=burial",
  );
});

test.each([
  ["a", "Type at least 2 characters."],
  ["x".repeat(101), "Use at most 100 characters."],
])("US-016 AC5 the query %# is checked before any request", async (query, message) => {
  serve(() => json(500));
  renderApp(`/search?q=${query}`);

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.getByLabelText("Album or artist")).toHaveAttribute("aria-invalid", "true");
  expect(callsTo("/api/v1/albums")).toHaveLength(0);
});

test("US-016 AC3 degraded external search keeps local results with a notice", async () => {
  serve(() => json(200, searchPage("burial", [searchItem(1)], { external_status: "unavailable" })));
  renderApp("/search?q=burial");

  expect(await screen.findByText(/Some results may be missing/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Album 1/ })).toBeInTheDocument();
});

test("US-014 AC3 offline searches without matches explain the local catalog", async () => {
  serve(() => json(200, searchPage("zzz", [], { external_status: "offline" })));
  renderApp("/search?q=zzz");

  expect(
    await screen.findByText("Not found in the local catalog (offline mode)"),
  ).toBeInTheDocument();
});

test("US-016 AC6 no matches suggest checking the spelling", async () => {
  serve(() => json(200, searchPage("zzz", [])));
  renderApp("/search?q=zzz");

  expect(await screen.findByText(/Check the spelling/)).toBeInTheDocument();
});

test("US-043 a failed search can be retried", async () => {
  let calls = 0;
  serve(() => {
    calls += 1;
    return calls === 1
      ? Promise.reject(new TypeError("offline"))
      : json(200, searchPage("burial", [searchItem(1)]));
  });
  renderApp("/search?q=burial");

  await userEvent.click(await screen.findByRole("button", { name: "Retry" }));

  expect(await screen.findByRole("link", { name: /Album 1/ })).toBeInTheDocument();
});

test("US-013 results not yet imported open through the MBID route", async () => {
  serve((call) => {
    if (call.url === "/api/v1/albums") {
      return json(
        200,
        searchPage("windowlicker", [searchItem(1, { id: null, mbid: MBID, imported: false })]),
      );
    }
    if (call.url === `/api/v1/albums/mbid/${MBID}`) {
      return json(200, albumDetail());
    }
    return json(200, albumDetail());
  });
  const { router } = renderApp("/search?q=windowlicker");

  const link = await screen.findByRole("link", { name: /Album 1/ });
  expect(link).toHaveAttribute("href", `/albums/mbid/${MBID}`);
  await userEvent.click(link);

  expect(
    await screen.findByRole("heading", { level: 1, name: "Windowlicker" }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/albums/album-1");
});

test("US-013 AC6 an unavailable catalog shows how long to wait", async () => {
  serve(
    () =>
      new Response(JSON.stringify({ code: "catalog_unavailable", status: 503 }), {
        status: 503,
        headers: { "Content-Type": "application/json", "Retry-After": "30" },
      }),
  );
  renderApp(`/albums/mbid/${MBID}`);

  expect(await screen.findByRole("alert")).toHaveTextContent("Try again in about 30 seconds.");
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});

test("US-013 AC4 singles and other release types are explained", async () => {
  serve(() => json(422, { code: "unsupported_release_type", status: 422 }));
  renderApp(`/albums/mbid/${MBID}`);

  expect(await screen.findByRole("heading", { name: "Not an album or EP" })).toBeInTheDocument();
});

test("US-013 AC5 a malformed MBID is rejected without a request", () => {
  serve(() => json(500));
  renderApp("/albums/mbid/not-an-mbid");

  expect(screen.getByText("That isn't a valid MusicBrainz ID")).toBeInTheDocument();
  expect(callsTo("/api/v1/albums/mbid/not-an-mbid")).toHaveLength(0);
});

test("US-017 guests see the album with its stated date precision, histogram and reviews", async () => {
  serve(() => json(200, albumDetail()));
  renderApp("/albums/album-1");

  expect(
    await screen.findByRole("heading", { level: 1, name: "Windowlicker" }),
  ).toBeInTheDocument();
  expect(screen.getByText("1999")).toBeInTheDocument();
  expect(screen.getByText("3.8")).toBeInTheDocument();
  expect(screen.getByText("electronic")).toBeInTheDocument();
  expect(screen.getByText("4.0 stars: 1 rating")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Aphex Twin" })).toHaveAttribute(
    "href",
    "/artists/artist-1",
  );
  expect(
    screen.getByRole("img", { name: "Cover of Windowlicker by Aphex Twin" }),
  ).toBeInTheDocument();
  expect(screen.getByText("<b>Glitchy</b> and gorgeous…")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "All reviews" })).toHaveAttribute(
    "href",
    "/albums/album-1/reviews",
  );
  const sources = screen.getByRole("complementary", { name: "Data sources" });
  expect(within(sources).getByRole("link", { name: "MusicBrainz" })).toHaveAttribute(
    "href",
    `https://musicbrainz.org/release-group/${MBID}`,
  );
  const activity = screen.getByRole("region", { name: "Your activity" });
  expect(within(activity).getByRole("link", { name: "Log in" })).toHaveAttribute(
    "href",
    "/login?next=%2Falbums%2Falbum-1",
  );
  expect(within(activity).getByText(/to rate, review and log this album/)).toBeInTheDocument();
  expect(within(activity).queryByRole("radio")).toBeNull();
});

test("US-017 AC2 an unrated album says so", async () => {
  serve(() =>
    json(200, albumDetail({ stats: { average: null, count: 0, distribution: Array(10).fill(0) } })),
  );
  renderApp("/albums/album-1");

  expect((await screen.findAllByText("No ratings yet")).length).toBeGreaterThan(0);
});

test("US-017 AC3 signed-in viewers see their own data, which never outlives their session", async () => {
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
  serve((call) =>
    json(
      200,
      albumDetail(
        call.authorization === null
          ? {}
          : { viewer: { rating: 4.5, review_id: "review-9", diary_count: 2 } },
      ),
    ),
  );
  renderApp("/albums/album-1");

  const activity = await screen.findByRole("region", { name: "Your activity" });
  expect(
    await within(activity).findByRole("group", { name: "Your rating: 4.5 out of 5" }),
  ).toBeInTheDocument();
  expect(within(activity).getByText("2 times")).toBeInTheDocument();
  expect(within(activity).getByRole("link", { name: "Open your review" })).toHaveAttribute(
    "href",
    "/reviews/review-9",
  );

  act(() => {
    endSession();
  });

  expect(
    await within(await screen.findByRole("region", { name: "Your activity" })).findByRole("link", {
      name: "Log in",
    }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: /Your rating/ })).toBeNull();
  expect(callsTo("/api/v1/albums/album-1").at(-1)?.authorization).toBeNull();
});

test("US-017 AC7 an unknown album is a 404 page", async () => {
  serve(() => json(404, { code: "not_found", status: 404 }));
  renderApp("/albums/missing");

  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

test("US-043 a catalog outage on the album page offers a retry", async () => {
  serve(() => json(503, { code: "catalog_unavailable", status: 503 }));
  renderApp("/albums/album-1");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Music catalog temporarily unavailable",
  );
});
