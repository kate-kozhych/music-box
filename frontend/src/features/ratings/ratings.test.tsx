import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { setAccessToken } from "@/api/tokenStore";
import { albumDetail, albumStats } from "@/test/catalog";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const RATING = "/api/v1/albums/album-1/rating";

type Server = { rating: number | null; count: number };

function ratingServer(
  server: Server,
  onRating?: (call: RecordedCall) => Response | Promise<Response> | null,
) {
  serve(async (call) => {
    if (call.url === RATING) {
      const override = onRating?.(call);
      if (override !== null && override !== undefined) {
        return override;
      }
      if (call.method === "DELETE") {
        server.rating = null;
        return new Response(null, { status: 204 });
      }
      server.rating = (JSON.parse(call.body ?? "{}") as { value: number }).value;
      return json(200, { value: server.rating, album_stats: albumStats(server.rating, 1) });
    }
    return json(
      200,
      albumDetail({
        stats: albumStats(server.rating, server.rating === null ? 0 : 1),
        viewer:
          call.authorization === null
            ? { rating: null, review_id: null, diary_count: 0 }
            : { rating: server.rating, review_id: null, diary_count: 0 },
      }),
    );
  });
}

function sent(): (number | null)[] {
  return callsTo(RATING).map((call) =>
    call.method === "DELETE" ? null : (JSON.parse(call.body ?? "{}") as { value: number }).value,
  );
}

beforeEach(() => {
  resetSession();
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
});

test("US-019 AC7 arrow keys move the rating by half a star and announce it", async () => {
  ratingServer({ rating: 4, count: 1 });
  renderApp("/albums/album-1");

  const group = await screen.findByRole("group", { name: "Your rating: 4.0 out of 5" });
  const four = within(group).getByRole("radio", { name: "4.0 stars" });
  expect(four).toBeChecked();
  four.focus();
  await userEvent.keyboard("{ArrowRight}");

  expect(
    await screen.findByRole("group", { name: "Your rating: 4.5 out of 5" }),
  ).toBeInTheDocument();
  await waitFor(() => {
    expect(sent()).toEqual([4.5]);
  });
  expect(within(group).getAllByRole("radio")).toHaveLength(10);
});

test("US-019 AC1 the album shows the aggregate returned by the server", async () => {
  ratingServer({ rating: null, count: 0 });
  renderApp("/albums/album-1");

  await userEvent.click(await screen.findByRole("radio", { name: "3.5 stars" }));

  const ratings = screen.getByRole("region", { name: "Community rating" });
  expect(await within(ratings).findByText("3.5")).toBeInTheDocument();
  expect(within(ratings).getByText(/out of 5 · 1 rating$/)).toBeInTheDocument();
});

test("US-019 AC4 removing the rating sends DELETE and clears the control", async () => {
  ratingServer({ rating: 3, count: 1 });
  renderApp("/albums/album-1");

  await userEvent.click(await screen.findByRole("button", { name: /Remove rating/ }));

  expect(await screen.findByRole("group", { name: "Your rating: no rating" })).toBeInTheDocument();
  expect(sent()).toEqual([null]);
});

test("a failed rating rolls back to the saved value", async () => {
  ratingServer({ rating: 3, count: 1 }, () => json(500, { code: "internal_error", status: 500 }));
  renderApp("/albums/album-1");

  await userEvent.click(await screen.findByRole("radio", { name: "5.0 stars" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Your rating wasn't changed.");
  expect(screen.getByRole("group", { name: "Your rating: 3.0 out of 5" })).toBeInTheDocument();
});

test("overlapping choices are sent in order and the last one wins", async () => {
  let release: () => void = () => {};
  let first = true;
  const server = { rating: 2, count: 1 };
  ratingServer(server, (call) => {
    if (!first) {
      return null;
    }
    first = false;
    return new Promise((resolve) => {
      release = () => {
        server.rating = (JSON.parse(call.body ?? "{}") as { value: number }).value;
        resolve(json(200, { value: server.rating, album_stats: albumStats(server.rating, 1) }));
      };
    });
  });
  renderApp("/albums/album-1");

  fireEvent.click(await screen.findByRole("radio", { name: "3.0 stars" }));
  fireEvent.click(screen.getByRole("radio", { name: "4.0 stars" }));
  fireEvent.click(screen.getByRole("radio", { name: "4.5 stars" }));
  expect(screen.getByRole("group", { name: "Your rating: 4.5 out of 5" })).toBeInTheDocument();
  await waitFor(() => {
    expect(sent()).toEqual([3]);
  });

  await act(async () => {
    release();
    await Promise.resolve();
  });

  await waitFor(() => {
    expect(sent()).toEqual([3, 4.5]);
  });
  expect(server.rating).toBe(4.5);
  expect(
    await screen.findByRole("group", { name: "Your rating: 4.5 out of 5" }),
  ).toBeInTheDocument();
});

test("a rating answered after sign-out never reaches the next session's cache", async () => {
  let release: () => void = () => {};
  ratingServer(
    { rating: null, count: 0 },
    () =>
      new Promise((resolve) => {
        release = () => {
          resolve(json(200, { value: 5, album_stats: albumStats(5, 1) }));
        };
      }),
  );
  renderApp("/albums/album-1");
  fireEvent.click(await screen.findByRole("radio", { name: "5.0 stars" }));

  act(() => {
    endSession();
  });
  await act(async () => {
    release();
    await Promise.resolve();
  });

  const activity = await screen.findByRole("region", { name: "Your activity" });
  expect(await within(activity).findByRole("link", { name: "Log in" })).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: /Your rating/ })).toBeNull();
  expect(
    within(screen.getByRole("region", { name: "Community rating" })).getByText("No ratings yet"),
  ).toBeInTheDocument();
});
