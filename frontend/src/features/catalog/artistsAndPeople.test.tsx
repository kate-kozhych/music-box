import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { albumDetail, attribution } from "@/test/catalog";
import { callsTo, json, serve } from "@/test/http";
import { admin, renderApp, resetSession, signIn } from "@/test/renderApp";

const ARTIST_MBID = "65016d2c-b183-405b-91a4-275e6b7b5600";

function person(username: string, extra = {}) {
  return {
    user_id: `id-${username}`,
    username,
    display_name: username.charAt(0).toUpperCase() + username.slice(1),
    avatar_url: null,
    status: "active",
    ...extra,
  };
}

function peoplePage(items: unknown[], extra = {}) {
  return { items, page: 1, size: 20, total: items.length, ...extra };
}

function artistAlbum(index: number, extra = {}) {
  return {
    id: `album-${index}`,
    mbid: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `Record ${index}`,
    artist_credit: "Aphex Twin",
    year: 1990 + index,
    type: index % 2 === 0 ? "EP" : "ALBUM",
    release_date: String(1990 + index),
    release_date_precision: "YEAR",
    cover_url: null,
    average: index === 1 ? 4.5 : null,
    rating_count: index === 1 ? 2 : 0,
    ...extra,
  };
}

function artistDetail(extra = {}) {
  return {
    id: "artist-1",
    mbid: ARTIST_MBID,
    name: "Aphex Twin",
    sort_name: "Aphex Twin",
    type: "Person",
    country: "GB",
    disambiguation: "",
    albums: [artistAlbum(1), artistAlbum(2)],
    albums_truncated: false,
    source: { name: "MusicBrainz", url: `https://musicbrainz.org/artist/${ARTIST_MBID}` },
    attribution,
    ...extra,
  };
}

beforeEach(() => {
  resetSession();
});

test("US-012 the People tab keeps the query in the URL and links results to profiles", async () => {
  serve((call) =>
    call.url === "/api/v1/users"
      ? json(200, peoplePage([person("anna"), person("annie")]))
      : json(200, {
          items: [],
          page: 1,
          size: 20,
          total: 0,
          external_status: "offline",
          attribution,
        }),
  );
  const { router } = renderApp("/search?q=ann");

  const tabs = await screen.findByRole("navigation", { name: "Search in" });
  expect(within(tabs).getByRole("link", { name: "Albums" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await userEvent.click(within(tabs).getByRole("link", { name: "People" }));

  expect(await screen.findByRole("link", { name: "Anna" })).toHaveAttribute("href", "/u/anna");
  expect(screen.getByText("@annie")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("2 people for “ann”");
  expect(new URLSearchParams(router.state.location.search).get("type")).toBe("users");
  expect(new URLSearchParams(router.state.location.search).get("q")).toBe("ann");
  expect(within(tabs).getByRole("link", { name: "People" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByLabelText("Name or username")).toHaveValue("ann");
  expect(callsTo("/api/v1/users").map((call) => call.query.get("q"))).toEqual(["ann"]);
  expect(callsTo("/api/v1/users")[0]?.query.get("size")).toBe("20");
  expect(screen.queryByText("Blocked")).toBeNull();
});

test("US-012 typing on the People tab searches people and keeps the tab", async () => {
  serve(() => json(200, peoplePage([person("burial_fan")])));
  const { router } = renderApp("/search?type=users");

  expect(await screen.findByText("Search for people")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Name or username"), "bur");

  expect(await screen.findByRole("link", { name: "Burial_fan" })).toBeInTheDocument();
  expect(router.state.location.search).toBe("?type=users&q=bur");
  expect(callsTo("/api/v1/albums")).toHaveLength(0);
});

test("US-012 people pages come from the URL and keep the tab and query", async () => {
  serve((call) =>
    json(200, peoplePage([person("user21")], { page: Number(call.query.get("page")), total: 45 })),
  );
  renderApp("/search?type=users&q=user&page=2");

  expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
  expect(callsTo("/api/v1/users")[0]?.query.get("page")).toBe("2");
  expect(screen.getByRole("link", { name: "Next →" })).toHaveAttribute(
    "href",
    "/search?type=users&q=user&page=3",
  );
  expect(screen.getByRole("link", { name: "Albums" })).toHaveAttribute("href", "/search?q=user");
});

test.each([
  ["a", "Type at least 2 characters."],
  ["x".repeat(51), "Use at most 50 characters."],
])("US-012 the people query %# is checked before any request", async (query, message) => {
  serve(() => json(500));
  renderApp(`/search?type=users&q=${query}`);

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.getByLabelText("Name or username")).toHaveAttribute("aria-invalid", "true");
  expect(callsTo("/api/v1/users")).toHaveLength(0);
});

test("US-012 no matching people says so", async () => {
  serve(() => json(200, peoplePage([])));
  renderApp("/search?type=users&q=zzz");

  expect(await screen.findByText("No people found")).toBeInTheDocument();
});

test("US-043 a failed people search can be retried", async () => {
  let calls = 0;
  serve(() => {
    calls += 1;
    return calls === 1
      ? Promise.reject(new TypeError("offline"))
      : json(200, peoplePage([person("anna")]));
  });
  renderApp("/search?type=users&q=ann");

  await userEvent.click(await screen.findByRole("button", { name: "Retry" }));

  expect(await screen.findByRole("link", { name: "Anna" })).toBeInTheDocument();
});

test("C05 Admins see blocked people labelled", async () => {
  signIn(admin);
  serve(() => json(200, peoplePage([person("bad", { status: "blocked" }), person("badger")])));
  renderApp("/search?type=users&q=bad");

  const list = await screen.findByRole("list", { name: "People matching bad" });
  const rows = within(list).getAllByRole("listitem");
  expect(within(rows[0] as HTMLElement).getByText("Blocked")).toBeInTheDocument();
  expect(within(rows[1] as HTMLElement).queryByText("Blocked")).toBeNull();
});

test("US-016 the Albums tab stays the default for existing search URLs", async () => {
  serve(() =>
    json(200, {
      items: [],
      page: 1,
      size: 20,
      total: 0,
      external_status: "ok",
      attribution,
    }),
  );
  renderApp("/search?q=burial");

  expect(await screen.findByText(/Check the spelling/)).toBeInTheDocument();
  expect(screen.getByLabelText("Album or artist")).toHaveAttribute("maxLength", "100");
  expect(callsTo("/api/v1/users")).toHaveLength(0);
});

test("US-015 the artist page lists stored albums oldest first with attribution", async () => {
  serve(() => json(200, artistDetail()));
  renderApp("/artists/artist-1");

  expect(await screen.findByRole("heading", { level: 1, name: "Aphex Twin" })).toBeInTheDocument();
  expect(screen.getByText("Person · United Kingdom")).toBeInTheDocument();
  const grid = screen.getByRole("list", { name: "Albums and EPs by Aphex Twin" });
  const cards = within(grid).getAllByRole("listitem");
  expect(cards).toHaveLength(2);
  expect(within(cards[0] as HTMLElement).getByRole("link", { name: /Record 1/ })).toHaveAttribute(
    "href",
    "/albums/album-1",
  );
  expect(within(cards[0] as HTMLElement).getByText("★ 4.5 · 2 ratings")).toBeInTheDocument();
  expect(within(cards[1] as HTMLElement).getByText("1992 · EP")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View on MusicBrainz" })).toHaveAttribute(
    "href",
    `https://musicbrainz.org/artist/${ARTIST_MBID}`,
  );
  const sources = screen.getByRole("complementary", { name: "Data sources" });
  expect(sources).toHaveTextContent("(this artist)");
  expect(screen.queryByRole("note")).toBeNull();
  expect(callsTo("/api/v1/artists/artist-1")).toHaveLength(1);
});

test("US-015 a truncated discography says only the first releases are shown", async () => {
  serve(() => json(200, artistDetail({ albums_truncated: true })));
  renderApp("/artists/artist-1");

  expect(await screen.findByRole("note")).toHaveTextContent("Showing the first 2 releases");
});

test("US-015 an artist with no stored albums has an empty state", async () => {
  serve(() => json(200, artistDetail({ albums: [], disambiguation: "electronic musician" })));
  renderApp("/artists/artist-1");

  expect(await screen.findByText("No albums in the catalog yet")).toBeInTheDocument();
  expect(screen.getByText("electronic musician")).toBeInTheDocument();
});

test("US-015 AC4 an unknown artist is a 404 page", async () => {
  serve(() => json(404, { code: "unknown_artist", status: 404 }));
  renderApp("/artists/missing");

  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

test("US-043 an artist page outage offers a retry", async () => {
  serve(() => json(500, { code: "internal_error", status: 500 }));
  renderApp("/artists/artist-1");

  expect(await screen.findByRole("button", { name: "Retry" })).toBeInTheDocument();
});

test("US-015 AC1 every credited artist on the album page links to its artist page", async () => {
  serve(() =>
    json(
      200,
      albumDetail({
        artist_credit: "Burial & Four Tet",
        artists: [
          { id: "a-1", mbid: "m-1", name: "Burial", join_phrase: " & ", url: "https://x" },
          { id: "a-2", mbid: "m-2", name: "Four Tet", join_phrase: "", url: "https://y" },
        ],
      }),
    ),
  );
  renderApp("/albums/album-1");

  expect(await screen.findByRole("link", { name: "Burial" })).toHaveAttribute(
    "href",
    "/artists/a-1",
  );
  expect(screen.getByRole("link", { name: "Four Tet" })).toHaveAttribute("href", "/artists/a-2");
  expect(screen.getByText(/&/, { selector: "p" })).toHaveTextContent("Burial & Four Tet");
});

test("US-015 AC1 a credit that differs from the artist names keeps the text and lists links", async () => {
  serve(() =>
    json(
      200,
      albumDetail({
        artist_credit: "The Artist Formerly Known",
        artists: [{ id: "a-9", mbid: "m-9", name: "Prince", join_phrase: "", url: "https://z" }],
      }),
    ),
  );
  renderApp("/albums/album-1");

  expect(await screen.findByText("The Artist Formerly Known")).toBeInTheDocument();
  const links = screen.getByRole("list", { name: "Credited artists" });
  expect(within(links).getByRole("link", { name: "Prince" })).toHaveAttribute(
    "href",
    "/artists/a-9",
  );
});
