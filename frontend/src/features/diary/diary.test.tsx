import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { setAccessToken } from "@/api/tokenStore";
import { albumDetail, albumSummary } from "@/test/catalog";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { admin, ann, renderApp, resetSession, signIn } from "@/test/renderApp";

import { dayProblem, localToday } from "./diaryDates";

const annUser = { user_id: ann.id, username: "ann", display_name: "Ann", avatar_url: null };
const bobUser = { user_id: "user-bob", username: "bob", display_name: "Bob", avatar_url: null };

function entry(extra: Record<string, unknown> = {}) {
  return {
    id: "entry-1",
    album: albumSummary(),
    user: annUser,
    listened_on: "2026-11-20",
    rating: 4,
    note: "Late night",
    visibility: "public",
    relisten: false,
    truncated: false,
    hidden: false,
    hidden_reason: null,
    created_at: "2026-11-20T22:00:00Z",
    updated_at: "2026-11-20T22:00:00Z",
    ...extra,
  };
}

function profile(username: string, isSelf: boolean) {
  return {
    user_id: username === "ann" ? ann.id : "user-bob",
    username,
    display_name: username === "ann" ? "Ann" : "Bob",
    bio: "",
    avatar_url: null,
    joined_at: "2026-01-01T00:00:00Z",
    counts: { followers: 0, following: 0, reviews: 0, diary_entries: 3, ratings: 1, posts: 0 },
    favourites: { albums: [], artists: [] },
    viewer: { follows: isSelf ? null : false, is_self: isSelf },
  };
}

function route(handlers: Record<string, (call: RecordedCall) => Response | Promise<Response>>) {
  serve((call) => {
    const handler = handlers[`${call.method} ${call.url}`] ?? handlers[call.url];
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

test("US-023 AC5 dates must be from 1900 up to today", () => {
  expect(dayProblem("2026-11-30", "2026-11-30")).toBeNull();
  expect(dayProblem("2026-12-01", "2026-11-30")).toMatch(/hasn't happened/);
  expect(dayProblem("1899-12-31", "2026-11-30")).toMatch(/1900/);
  expect(dayProblem("", "2026-11-30")).not.toBeNull();
  expect(localToday(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
});

test("US-042 AC4 the log dialog traps focus, closes on Escape and returns focus", async () => {
  signInAs(ann);
  route({ "/api/v1/albums/album-1": () => json(200, albumDetail()) });
  renderApp("/albums/album-1");

  const opener = await screen.findByRole("button", { name: "Log a listen" });
  await userEvent.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Log a listen" });
  expect(within(dialog).getByLabelText("Listened on")).toHaveValue(localToday());
  expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close" }));

  await userEvent.tab({ shift: true });
  expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" }));
  await userEvent.tab();
  expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close" }));

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(opener).toHaveFocus();
});

test("focus returns to Log a listen even when the click didn't focus it", async () => {
  signInAs(ann);
  route({ "/api/v1/albums/album-1": () => json(200, albumDetail()) });
  renderApp("/albums/album-1");

  const opener = await screen.findByRole("button", { name: "Log a listen" });
  (document.activeElement as HTMLElement | null)?.blur();
  fireEvent.click(opener);
  fireEvent.keyDown(document, { key: "Escape" });

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(opener).toHaveFocus();
});

test("US-023 AC2 / US-026 AC2 a private listen with a rating warns that the album rating is public", async () => {
  signInAs(ann);
  route({
    "/api/v1/albums/album-1": () => json(200, albumDetail()),
    "POST /api/v1/diary-entries": () =>
      json(201, entry({ id: "entry-9", relisten: true, visibility: "private" })),
  });
  renderApp("/albums/album-1");

  await userEvent.click(await screen.findByRole("button", { name: "Log a listen" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.click(within(dialog).getByRole("radio", { name: "4.0 stars" }));
  expect(within(dialog).getByText(/also sets your album rating to 4.0/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("radio", { name: /Private/ }));
  expect(within(dialog).getByRole("note")).toHaveTextContent("your album rating of 4.0 is public");
  await userEvent.type(within(dialog).getByLabelText("Note"), "Headphones");
  await userEvent.click(within(dialog).getByRole("button", { name: "Log listen" }));

  expect(await screen.findByText(/Logged as a re-listen/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View entry" })).toHaveAttribute(
    "href",
    "/diary/entry-9",
  );
  expect(JSON.parse(callsTo("/api/v1/diary-entries")[0]?.body ?? "{}")).toEqual({
    album_id: "album-1",
    listened_on: localToday(),
    rating: 4,
    note: "Headphones",
    visibility: "private",
  });
});

test("US-023 AC3/AC5 future dates and long notes are refused before sending", async () => {
  signInAs(ann);
  route({ "/api/v1/albums/album-1": () => json(200, albumDetail()) });
  renderApp("/albums/album-1");

  await userEvent.click(await screen.findByRole("button", { name: "Log a listen" }));
  const dialog = screen.getByRole("dialog");
  const date = within(dialog).getByLabelText("Listened on");
  await userEvent.clear(date);
  await userEvent.type(date, "2999-01-01");
  await userEvent.click(within(dialog).getByLabelText("Note"));
  await userEvent.paste("x".repeat(1001));
  await userEvent.click(within(dialog).getByRole("button", { name: "Log listen" }));

  expect(within(dialog).getByText("That day hasn't happened yet.")).toBeInTheDocument();
  expect(within(dialog).getByText("Use at most 1000 characters.")).toBeInTheDocument();
  expect(callsTo("/api/v1/diary-entries")).toHaveLength(0);
});

test("US-025 AC1 editing a listen's rating says it won't change the album rating", async () => {
  signInAs(ann);
  let current = entry();
  route({
    "GET /api/v1/diary-entries/entry-1": () => json(200, current),
    "PATCH /api/v1/diary-entries/entry-1": (call) => {
      current = { ...current, ...(JSON.parse(call.body ?? "{}") as object) };
      return json(200, current);
    },
  });
  renderApp("/diary/entry-1");

  await userEvent.click(await screen.findByRole("button", { name: "Edit entry" }));
  const dialog = screen.getByRole("dialog", { name: "Edit listen" });
  expect(within(dialog).getByText(/doesn't change your album rating/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("radio", { name: "2.5 stars" }));
  await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(
    JSON.parse(
      callsTo("/api/v1/diary-entries/entry-1").find((c) => c.method === "PATCH")?.body ?? "{}",
    ),
  ).toMatchObject({ rating: 2.5 });
  expect(callsTo("/api/v1/albums/album-1/rating")).toHaveLength(0);
  expect(await screen.findByText("2.5 ★")).toBeInTheDocument();
});

test("US-025 AC2 deleting a listen keeps the album rating and returns to the diary", async () => {
  signInAs(ann);
  route({
    "GET /api/v1/diary-entries/entry-1": () => json(200, entry()),
    "DELETE /api/v1/diary-entries/entry-1": () => new Response(null, { status: 204 }),
    "/api/v1/users/ann": () => json(200, profile("ann", true)),
    "/api/v1/users/ann/diary": () => json(200, { items: [], next_cursor: null }),
  });
  const { router } = renderApp("/diary/entry-1");

  await userEvent.click(await screen.findByRole("button", { name: "Delete entry" }));
  const confirm = screen.getByRole("group", { name: "Confirm deletion" });
  expect(confirm).toHaveTextContent("Your album rating isn't affected.");
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/u/ann/diary");
  });
  expect(callsTo("/api/v1/albums/album-1/rating")).toHaveLength(0);
});

test.each([
  [
    "another user",
    bobUser.user_id === "user-bob" ? { ...ann, id: "user-carol", username: "carol" } : ann,
  ],
  ["an admin", admin],
  ["a guest", null],
])("US-026 AC1 / AZ-01 a private entry is a 404 for %s", async (_who, user) => {
  if (user !== null) {
    signInAs(user);
  }
  route({ "/api/v1/diary-entries/entry-1": () => json(404, { code: "not_found", status: 404 }) });
  renderApp("/diary/entry-1");

  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

test("US-024 AC4 owners see private entries marked; visitors see public entries without actions", async () => {
  signInAs(ann);
  route({ "/api/v1/diary-entries/entry-1": () => json(200, entry({ visibility: "private" })) });
  const { unmount } = renderApp("/diary/entry-1");
  expect(await screen.findByText("Private")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Edit entry" })).toBeInTheDocument();
  unmount();

  resetSession();
  route({ "/api/v1/diary-entries/entry-1": () => json(200, entry({ user: bobUser })) });
  renderApp("/diary/entry-1");
  expect(await screen.findByText("Late night")).toBeInTheDocument();
  expect(screen.queryByText("Public")).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit entry" })).toBeNull();
});

test("US-024 the diary tab groups by month, filters by year and continues months across pages", async () => {
  route({
    "/api/v1/users/bob": () => json(200, profile("bob", false)),
    "/api/v1/users/bob/diary": (call) => {
      if (call.query.get("cursor") === "next") {
        return json(200, {
          items: [entry({ id: "e3", user: bobUser, listened_on: "2026-10-02", note: "" })],
          next_cursor: null,
        });
      }
      return json(200, {
        items: [
          entry({ id: "e1", user: bobUser, listened_on: "2026-11-20", relisten: true }),
          entry({ id: "e2", user: bobUser, listened_on: "2026-10-15", rating: null }),
        ],
        next_cursor: "next",
      });
    },
  });
  const { router } = renderApp("/u/bob/diary");

  expect(
    await screen.findByRole("heading", { level: 3, name: /November 2026/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 3, name: /October 2026/ })).toBeInTheDocument();
  expect(screen.getByText("Re-listen")).toBeInTheDocument();
  expect(screen.getByText("No rating")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Show earlier listens" }));
  await waitFor(() => {
    expect(screen.getAllByRole("link", { name: /Windowlicker.*listened/ })).toHaveLength(3);
  });
  expect(screen.getAllByRole("heading", { level: 3, name: /October 2026/ })).toHaveLength(1);

  await userEvent.selectOptions(screen.getByLabelText("Year"), "2025");
  await waitFor(() => {
    expect(router.state.location.search).toBe("?year=2025");
  });
  await waitFor(() => {
    expect(callsTo("/api/v1/users/bob/diary").at(-1)?.query.get("year")).toBe("2025");
  });
});

test("US-024 AC3 visitors never get private entries cached for the owner", async () => {
  signInAs(ann);
  route({
    "/api/v1/users/ann": (call) => json(200, profile("ann", call.authorization !== null)),
    "/api/v1/users/ann/diary": (call) =>
      json(200, {
        items:
          call.authorization === null
            ? [entry({ id: "public-1", note: "Public listen" })]
            : [entry({ id: "private-1", note: "Secret listen", visibility: "private" })],
        next_cursor: null,
      }),
  });
  renderApp("/u/ann/diary");

  expect(await screen.findByText("Secret listen")).toBeInTheDocument();
  expect(screen.getByText("Private")).toBeInTheDocument();

  act(() => {
    endSession();
  });

  expect(await screen.findByText("Public listen")).toBeInTheDocument();
  expect(screen.queryByText("Secret listen")).toBeNull();
});

test("the profile Ratings tab lists rated albums", async () => {
  route({
    "/api/v1/users/bob": () => json(200, profile("bob", false)),
    "/api/v1/users/bob/ratings": () =>
      json(200, {
        items: [
          {
            album: albumSummary(),
            value: 3.5,
            created_at: "2026-11-01T00:00:00Z",
            updated_at: "2026-11-02T00:00:00Z",
          },
        ],
        next_cursor: null,
      }),
  });
  renderApp("/u/bob/ratings");

  expect(await screen.findByRole("link", { name: "Windowlicker" })).toHaveAttribute(
    "href",
    "/albums/album-1",
  );
  expect(screen.getByText(/3\.5/)).toHaveTextContent("3.5 ★ out of 5");
});
