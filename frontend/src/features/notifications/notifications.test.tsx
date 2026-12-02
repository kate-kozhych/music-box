import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { setAccessToken } from "@/api/tokenStore";
import { store } from "@/app/store";
import { signedIn } from "@/features/auth/authSlice";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { ann, renderApp, resetSession, signIn } from "@/test/renderApp";

import type { Notification } from "@/api/generated/notificationApi";

import { notificationTarget } from "./notificationText";

const COUNT = "/api/v1/notifications/unread-count";
const LIST = "/api/v1/notifications";

const bob = { user_id: "user-bob", username: "bob", display_name: "Bob", avatar_url: null };

function notification(id: string, type: string, target: Record<string, unknown>, extra = {}) {
  return {
    id,
    type,
    actor: bob,
    target,
    created_at: "2026-12-01T10:00:00Z",
    read: false,
    ...extra,
  };
}

type Handlers = Record<string, (call: RecordedCall) => Response | Promise<Response>>;

function route(handlers: Handlers) {
  serve((call) => {
    const handler = handlers[`${call.method} ${call.url}`] ?? handlers[call.url];
    return handler === undefined ? json(200, { items: [], next_cursor: null }) : handler(call);
  });
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
  document.dispatchEvent(new Event("visibilitychange"));
}

function signInAs(user = ann) {
  signIn(user);
  setAccessToken(jwt(user.id), 900);
}

beforeEach(() => {
  resetSession();
  setVisibility("visible");
});

afterEach(() => {
  jest.useRealTimers();
});

test("US-036 AC6 the unread count polls every 60 s while visible and pauses while hidden", async () => {
  jest.useFakeTimers({ advanceTimers: true });
  signInAs();
  route({ [COUNT]: () => json(200, { count: 3 }) });
  renderApp("/explore");

  await waitFor(() => {
    expect(callsTo(COUNT)).toHaveLength(1);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(60_000);
  });
  await waitFor(() => {
    expect(callsTo(COUNT)).toHaveLength(2);
  });

  act(() => {
    setVisibility("hidden");
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(180_000);
  });
  expect(callsTo(COUNT)).toHaveLength(2);

  act(() => {
    setVisibility("visible");
  });
  await waitFor(() => {
    expect(callsTo(COUNT)).toHaveLength(3);
  });
});

test("desktop and mobile badges share one request and cap the display at 99+", async () => {
  signInAs();
  route({ [COUNT]: () => json(200, { count: 150 }) });
  renderApp("/explore");

  const desktop = within(screen.getByRole("navigation", { name: "Main" }));
  const mobile = within(screen.getByRole("navigation", { name: "Quick" }));
  expect(
    await desktop.findByRole("link", { name: /Notifications.*150 unread notifications/ }),
  ).toHaveTextContent("99+");
  expect(
    mobile.getByRole("link", { name: /Notifications.*150 unread notifications/ }),
  ).toHaveTextContent("99+");
  expect(callsTo(COUNT)).toHaveLength(1);
  expect(screen.queryByRole("status", { name: /unread/ })).toBeNull();
});

test("guests never request the count and logout stops polling", async () => {
  jest.useFakeTimers({ advanceTimers: true });
  route({ [COUNT]: () => json(200, { count: 2 }) });
  renderApp("/explore");
  await act(async () => {
    await jest.advanceTimersByTimeAsync(61_000);
  });
  expect(callsTo(COUNT)).toHaveLength(0);

  act(() => {
    signInAs();
  });
  await waitFor(() => {
    expect(callsTo(COUNT)).toHaveLength(1);
  });
  act(() => {
    endSession();
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(180_000);
  });
  expect(callsTo(COUNT)).toHaveLength(1);
  expect(screen.queryByText(/unread notifications/)).toBeNull();
});

test("switching accounts drops the previous user's count", async () => {
  signInAs();
  route({
    [COUNT]: (call) => json(200, { count: call.authorization === `Bearer ${jwt(ann.id)}` ? 5 : 1 }),
  });
  renderApp("/explore");
  expect(await screen.findAllByText("5")).not.toHaveLength(0);

  act(() => {
    endSession();
    setAccessToken(jwt("user-carol"), 900);
    store.dispatch(signedIn({ ...ann, id: "user-carol", username: "carol" }));
  });

  await waitFor(() => {
    expect(
      screen.getAllByRole("link", { name: /Notifications.*1 unread notification$/ }),
    ).toHaveLength(2);
  });
  expect(screen.queryByText("5")).toBeNull();
});

test.each([
  [notification("n1", "FOLLOW", { type: "user", id: "user-bob" }), "/u/bob"],
  [notification("n2", "LIKE", { type: "post", id: "p1", excerpt: "x" }), "/posts/p1"],
  [notification("n3", "LIKE", { type: "review", id: "r1" }), "/reviews/r1"],
  [
    notification("n4", "LIKE", {
      type: "comment",
      id: "c1",
      parent_type: "review",
      parent_id: "r2",
    }),
    "/reviews/r2",
  ],
  [
    notification("n5", "COMMENT", {
      type: "comment",
      id: "c2",
      parent_type: "post",
      parent_id: "p2",
    }),
    "/posts/p2",
  ],
  [notification("n6", "LIKE", { type: "diary_entry", id: "d1" }), null],
  [notification("n8", "COMMENT", { type: "post", id: "p9" }), null],
  [
    notification("n9", "COMMENT", {
      type: "comment",
      id: "c9",
      parent_type: "diary_entry",
      parent_id: "d9",
    }),
    null,
  ],
  [notification("n10", "LIKE", { type: "comment", id: "c10" }), null],
  [
    notification("n11", "REPLY", {
      type: "comment",
      id: "c11",
      parent_type: "post",
      parent_id: "p1",
    }),
    null,
  ],
  [
    notification(
      "n7",
      "FOLLOW",
      { type: "user", id: "u" },
      { actor: { user_id: "u", username: null } },
    ),
    null,
  ],
])("targets resolve from the contract fields (%#)", (item, expected) => {
  expect(notificationTarget(item as unknown as Notification)).toBe(expected);
});

test("US-037 AC4 opening a notification marks it read and goes to the parent discussion", async () => {
  signInAs();
  let read = false;
  route({
    [COUNT]: () => json(200, { count: read ? 0 : 1 }),
    [`GET ${LIST}`]: () =>
      json(200, {
        items: [
          notification(
            "n1",
            "COMMENT",
            {
              type: "comment",
              id: "c1",
              parent_type: "post",
              parent_id: "p1",
              excerpt: "Nice pick",
            },
            { read },
          ),
        ],
        next_cursor: null,
      }),
    "POST /api/v1/notifications/n1/read": () => {
      read = true;
      return new Response(null, { status: 204 });
    },
    "/api/v1/posts/p1": () => json(404, { code: "not_found", status: 404 }),
  });
  const { router } = renderApp("/notifications");

  const link = await screen.findByRole("link", { name: /Bob commented on your post.*\(unread\)/ });
  expect(screen.getByText("New")).toBeInTheDocument();
  await userEvent.click(link);

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/posts/p1");
  });
  expect(callsTo("/api/v1/notifications/n1/read")).toHaveLength(1);
  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  await waitFor(() => {
    expect(screen.queryByText(/unread notification/)).toBeNull();
  });
});

test("US-037 AC2 a failed mark-as-read is reported and the item stays unread", async () => {
  signInAs();
  route({
    [COUNT]: () => json(200, { count: 1 }),
    [`GET ${LIST}`]: () =>
      json(200, {
        items: [notification("n1", "FOLLOW", { type: "user", id: "user-bob" })],
        next_cursor: null,
      }),
    "POST /api/v1/notifications/n1/read": () =>
      json(503, { code: "service_unavailable", status: 503 }),
  });
  renderApp("/notifications");

  await userEvent.click(await screen.findByRole("button", { name: /Mark as read/ }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't mark as read");
  expect(screen.getByText("New")).toBeInTheDocument();
});

test("US-036 AC2 the inbox pages newest first by cursor", async () => {
  signInAs();
  route({
    [COUNT]: () => json(200, { count: 0 }),
    [`GET ${LIST}`]: (call) =>
      call.query.get("cursor") === "older"
        ? json(200, {
            items: [notification("n3", "FOLLOW", { type: "user", id: "user-bob" }, { read: true })],
            next_cursor: null,
          })
        : json(200, {
            items: [
              notification("n1", "LIKE", { type: "post", id: "p1" }, { read: true }),
              notification("n2", "LIKE", { type: "review", id: "r1" }, { read: true }),
            ],
            next_cursor: "older",
          }),
  });
  renderApp("/notifications");

  await userEvent.click(await screen.findByRole("button", { name: "Show older notifications" }));

  expect(await screen.findByRole("link", { name: /Bob started following you/ })).toHaveAttribute(
    "href",
    "/u/bob",
  );
  expect(callsTo(LIST).map((call) => call.query.get("cursor"))).toEqual([null, "older"]);
  expect(screen.getByText("You're all caught up.")).toBeInTheDocument();
});

test("US-037 AC3 mark all leaves notifications that arrived after the cutoff unread", async () => {
  signInAs();
  let items = [notification("old", "LIKE", { type: "post", id: "p1" })];
  route({
    [COUNT]: () => json(200, { count: items.filter((item) => !item.read).length }),
    [`GET ${LIST}`]: () => json(200, { items, next_cursor: null }),
    "POST /api/v1/notifications/read-all": () => {
      items = [
        notification(
          "new",
          "FOLLOW",
          { type: "user", id: "user-bob" },
          { created_at: "2026-12-01T10:05:00Z" },
        ),
        ...items.map((item) => ({ ...item, read: true })),
      ];
      return new Response(null, { status: 204 });
    },
  });
  renderApp("/notifications");

  await userEvent.click(await screen.findByRole("button", { name: "Mark all as read" }));

  expect(await screen.findByText("Marked everything up to now as read.")).toBeInTheDocument();
  expect(
    await screen.findByRole("link", { name: /Bob started following you.*\(unread\)/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Bob liked your post$/ })).toBeInTheDocument();
  expect(await screen.findByText("You have 1 unread notification.")).toBeInTheDocument();
});

test("a failed mark-all is reported without claiming success", async () => {
  signInAs();
  route({
    [COUNT]: () => json(200, { count: 1 }),
    [`GET ${LIST}`]: () =>
      json(200, {
        items: [notification("n1", "LIKE", { type: "post", id: "p1" })],
        next_cursor: null,
      }),
    "POST /api/v1/notifications/read-all": () => json(500, { code: "internal_error", status: 500 }),
  });
  renderApp("/notifications");

  await userEvent.click(await screen.findByRole("button", { name: "Mark all as read" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't mark all as read");
  expect(screen.queryByText("Marked everything up to now as read.")).toBeNull();
  expect(await screen.findByText("New")).toBeInTheDocument();
});

test("overlapping read-one and read-all settle on the server's count", async () => {
  signInAs();
  let items = [
    notification("a", "LIKE", { type: "post", id: "p1" }),
    notification("b", "LIKE", { type: "post", id: "p2" }),
  ];
  let releaseAll: () => void = () => {};
  route({
    [COUNT]: () => json(200, { count: items.filter((item) => !item.read).length }),
    [`GET ${LIST}`]: () => json(200, { items, next_cursor: null }),
    "POST /api/v1/notifications/a/read": () => {
      items = items.map((item) => (item.id === "a" ? { ...item, read: true } : item));
      return new Response(null, { status: 204 });
    },
    "POST /api/v1/notifications/read-all": () =>
      new Promise((resolve) => {
        releaseAll = () => {
          items = items.map((item) => ({ ...item, read: true }));
          resolve(new Response(null, { status: 204 }));
        };
      }),
  });
  renderApp("/notifications");

  expect(await screen.findByText("You have 2 unread notifications.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
  fireEvent.click(screen.getAllByRole("button", { name: /Mark as read/ })[0] as HTMLElement);
  await waitFor(() => {
    expect(callsTo("/api/v1/notifications/read-all")).toHaveLength(1);
  });
  await waitFor(() => {
    expect(callsTo("/api/v1/notifications/a/read")).toHaveLength(1);
  });
  await act(async () => {
    releaseAll();
    await Promise.resolve();
  });

  expect(await screen.findByText("You're all caught up.")).toBeInTheDocument();
  expect(screen.queryByText("New")).toBeNull();
});

function commentNotification(read = false) {
  return notification(
    "n1",
    "COMMENT",
    { type: "comment", id: "c1", parent_type: "post", parent_id: "p1" },
    { read },
  );
}

test("US-037 AC2 a failed mark-as-read after opening a link stays visible and can be retried", async () => {
  signInAs();
  let attempts = 0;
  let read = false;
  route({
    [COUNT]: () => json(200, { count: read ? 0 : 1 }),
    [`GET ${LIST}`]: () => json(200, { items: [commentNotification(read)], next_cursor: null }),
    "POST /api/v1/notifications/n1/read": () => {
      attempts += 1;
      if (attempts === 1) {
        return json(503, { code: "service_unavailable", status: 503 });
      }
      read = true;
      return new Response(null, { status: 204 });
    },
    "/api/v1/posts/p1": () => json(404, { code: "not_found", status: 404 }),
  });
  const { router } = renderApp("/notifications");

  await userEvent.click(await screen.findByRole("link", { name: /Bob commented on your post/ }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/posts/p1");
  });
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Couldn't mark “Bob commented on your post” as read");
  expect(alert).toHaveTextContent("It stays unread.");
  expect(
    screen.getAllByRole("link", { name: /Notifications.*1 unread notification$/ }),
  ).toHaveLength(2);

  await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
  await waitFor(() => {
    expect(screen.queryByRole("alert")).toBeNull();
  });
  expect(attempts).toBe(2);
  await waitFor(() => {
    expect(screen.queryByText(/unread notification/)).toBeNull();
  });
});

test("a mark-as-read failure is dismissed by logout and never shown to the next account", async () => {
  signInAs();
  let release: (response: Response) => void = () => {};
  route({
    [COUNT]: () => json(200, { count: 1 }),
    [`GET ${LIST}`]: () => json(200, { items: [commentNotification()], next_cursor: null }),
    "POST /api/v1/notifications/n1/read": () =>
      new Promise<Response>((resolve) => {
        release = resolve;
      }),
    "/api/v1/posts/p1": () => json(404, { code: "not_found", status: 404 }),
  });
  renderApp("/notifications");

  await userEvent.click(await screen.findByRole("link", { name: /Bob commented on your post/ }));
  await waitFor(() => {
    expect(callsTo("/api/v1/notifications/n1/read")).toHaveLength(1);
  });
  act(() => {
    endSession();
    setAccessToken(jwt("user-carol"), 900);
    store.dispatch(signedIn({ ...ann, id: "user-carol", username: "carol" }));
  });
  await act(async () => {
    release(json(503, { code: "service_unavailable", status: 503 }));
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(store.getState().markReadFeedback.failure).toBeNull();
  });
  expect(screen.queryByText(/Couldn't mark/)).toBeNull();
});

test("an earlier failure banner disappears on logout", async () => {
  signInAs();
  route({
    [COUNT]: () => json(200, { count: 1 }),
    [`GET ${LIST}`]: () => json(200, { items: [commentNotification()], next_cursor: null }),
    "POST /api/v1/notifications/n1/read": () =>
      json(503, { code: "service_unavailable", status: 503 }),
    "/api/v1/posts/p1": () => json(404, { code: "not_found", status: 404 }),
  });
  renderApp("/notifications");

  await userEvent.click(await screen.findByRole("link", { name: /Bob commented on your post/ }));
  expect(await screen.findByText(/Couldn't mark/)).toBeInTheDocument();
  act(() => {
    endSession();
  });
  await waitFor(() => {
    expect(screen.queryByText(/Couldn't mark/)).toBeNull();
  });
});

test("notifications whose target can't be routed say so instead of claiming deletion", async () => {
  signInAs();
  route({
    [COUNT]: () => json(200, { count: 1 }),
    [`GET ${LIST}`]: () =>
      json(200, {
        items: [notification("n6", "LIKE", { type: "diary_entry", id: "d1" })],
        next_cursor: null,
      }),
  });
  renderApp("/notifications");

  expect(await screen.findByText("(can't be opened here)")).toBeInTheDocument();
  expect(screen.queryByText(/no longer available/)).toBeNull();
  expect(screen.queryByRole("link", { name: /Bob liked/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Mark as read/ })).toBeEnabled();
});
