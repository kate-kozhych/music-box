import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { setAccessToken } from "@/api/tokenStore";
import { store } from "@/app/store";
import { signedIn } from "@/features/auth/authSlice";
import { calls, callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { admin, ann, renderApp, resetSession, signIn } from "@/test/renderApp";

import { readFilters, writeFilters } from "./userFilters";

const USERS = "/api/v1/admin/users";
const ACCOUNT_LOG = "/api/v1/admin/users/moderation-log";
const CONTENT_LOG = "/api/v1/admin/moderation/log";

type Handlers = Record<string, (call: RecordedCall) => Response | Promise<Response>>;

function route(handlers: Handlers) {
  serve((call) => {
    const handler = handlers[`${call.method} ${call.url}`] ?? handlers[call.url];
    if (handler !== undefined) {
      return handler(call);
    }
    return json(200, { items: [], next_cursor: null, count: 0 });
  });
}

function signInAs(user: typeof ann) {
  signIn(user);
  setAccessToken(jwt(user.id), 900);
}

function account(username: string, extra: Record<string, unknown> = {}) {
  return {
    id: `id-${username}`,
    username,
    display_name: username.toUpperCase(),
    role: "USER",
    status: "active",
    created_at: "2026-11-20T10:00:00Z",
    ...extra,
  };
}

function page(items: unknown[], total = items.length, pageNumber = 1) {
  return json(200, { items, page: pageNumber, size: 20, total });
}

beforeEach(() => {
  resetSession();
});

test("US-039 guests are sent to sign in and never call admin endpoints", async () => {
  route({});
  const { router } = renderApp("/admin/users");
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/login");
  });
  expect(callsTo(USERS)).toHaveLength(0);
});

test.each(["/admin/users", "/admin/content-log", "/admin/account-log"])(
  "P-matrix users without the Admin role are refused %s before any request",
  async (path) => {
    signInAs(ann);
    route({});
    renderApp(path);
    expect(await screen.findByRole("alert")).toHaveTextContent("You don't have permission");
    expect(calls.filter((call) => call.url.includes("/admin/"))).toHaveLength(0);
  },
);

test("a backend 403 is shown even when the frontend thought the user was an admin", async () => {
  signInAs(admin);
  route({ [USERS]: () => json(403, { code: "forbidden", status: 403 }) });
  renderApp("/admin/users");
  expect(await screen.findByRole("alert")).toHaveTextContent(/permission/i);
});

test("US-039 the user list reads filters, sort and page from the URL", async () => {
  signInAs(admin);
  route({ [USERS]: () => page([account("anna")], 41, 2) });
  renderApp("/admin/users?username=an&role=ADMIN&status=blocked&sort=username&page=2");

  expect(await screen.findByText("ANNA")).toBeInTheDocument();
  const query = callsTo(USERS)[0]?.query;
  expect(Object.fromEntries(query ?? [])).toEqual({
    username: "an",
    role: "ADMIN",
    status: "blocked",
    sort: "username",
    page: "2",
    size: "20",
  });
  expect(screen.getByLabelText("Username starts with")).toHaveValue("an");
  expect(screen.getByLabelText("Role")).toHaveValue("ADMIN");
  expect(screen.getByLabelText("Status")).toHaveValue("blocked");
  expect(screen.getByLabelText("Sort by")).toHaveValue("username");
  expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
});

test("applying filters rewrites the URL and returns to the first page", async () => {
  signInAs(admin);
  route({ [USERS]: () => page([account("bob")], 45) });
  const { router } = renderApp("/admin/users?page=3");

  await screen.findByText("BOB");
  await userEvent.type(screen.getByLabelText("Username starts with"), " bo ");
  await userEvent.selectOptions(screen.getByLabelText("Status"), "active");
  await userEvent.click(screen.getByRole("button", { name: "Apply" }));

  await waitFor(() => {
    expect(router.state.location.search).toBe("?username=bo&status=active");
  });
  await waitFor(() => {
    expect(callsTo(USERS).at(-1)?.query.get("page")).toBe("1");
  });
  expect(callsTo(USERS).at(-1)?.query.get("username")).toBe("bo");

  await userEvent.click(screen.getByRole("link", { name: "Clear filters" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
});

test("offset pages move with Next and keep the filters", async () => {
  signInAs(admin);
  route({
    [USERS]: (call) =>
      page([account(`user${call.query.get("page") ?? "1"}`)], 45, Number(call.query.get("page"))),
  });
  const { router } = renderApp("/admin/users?role=USER");

  await screen.findByText("USER1");
  await userEvent.click(screen.getByRole("link", { name: /Next/ }));
  expect(await screen.findByText("USER2")).toBeInTheDocument();
  expect(router.state.location.search).toBe("?role=USER&page=2");
  expect(callsTo(USERS).at(-1)?.query.get("role")).toBe("USER");
});

test("unknown filter values are ignored instead of sent", () => {
  const filters = readFilters(new URLSearchParams("role=ROOT&status=gone&sort=x&page=-2"));
  expect(filters).toEqual({ username: "", role: null, status: null, sort: "created_at", page: 1 });
  expect(writeFilters(filters).toString()).toBe("");
});

test("a page past the end offers the last page", async () => {
  signInAs(admin);
  route({ [USERS]: () => page([], 25, 9) });
  renderApp("/admin/users?page=9");
  expect(await screen.findByText("This page is empty")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the last page" })).toHaveAttribute(
    "href",
    "/admin/users?page=2",
  );
});

test("US-039 AC1 blocking needs a reason, sends it and refreshes the list", async () => {
  signInAs(admin);
  let blocked = false;
  route({
    [USERS]: () => page([account("bob", { status: blocked ? "blocked" : "active" })]),
    [`POST ${USERS}/id-bob/block`]: () => {
      blocked = true;
      return new Response(null, { status: 204 });
    },
  });
  renderApp("/admin/users");

  await userEvent.click(await screen.findByRole("button", { name: "Block @bob" }));
  const dialog = screen.getByRole("dialog", { name: "Block @bob?" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Block" }));
  expect(within(dialog).getByText("Give a reason before continuing.")).toBeInTheDocument();
  expect(callsTo(`${USERS}/id-bob/block`)).toHaveLength(0);

  await userEvent.type(within(dialog).getByLabelText("Reason"), "Spam accounts");
  await userEvent.click(within(dialog).getByRole("button", { name: "Block" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(JSON.parse(callsTo(`${USERS}/id-bob/block`)[0]?.body ?? "{}")).toEqual({
    reason: "Spam accounts",
  });
  expect(screen.getByText("Blocked @bob. Their sessions were ended.")).toHaveFocus();
  expect(await screen.findByRole("button", { name: "Unblock @bob" })).toBeEnabled();
  expect(
    within(screen.getByRole("list", { name: "Users" })).getByText("Blocked"),
  ).toBeInTheDocument();
});

test("US-039 AC2 unblocking asks for confirmation and sends no body", async () => {
  signInAs(admin);
  route({
    [USERS]: () => page([account("bob", { status: "blocked" })]),
    [`POST ${USERS}/id-bob/unblock`]: () => new Response(null, { status: 204 }),
  });
  renderApp("/admin/users");

  await userEvent.click(await screen.findByRole("button", { name: "Unblock @bob" }));
  const dialog = screen.getByRole("dialog", { name: "Unblock @bob?" });
  expect(within(dialog).queryByLabelText("Reason")).toBeNull();
  await userEvent.click(within(dialog).getByRole("button", { name: "Unblock" }));
  await waitFor(() => {
    expect(callsTo(`${USERS}/id-bob/unblock`)).toHaveLength(1);
  });
  expect(callsTo(`${USERS}/id-bob/unblock`)[0]?.body).toBeNull();
});

test("an admin's own row offers no block action", async () => {
  signInAs(admin);
  route({ [USERS]: () => page([account("ada", { id: admin.id, role: "ADMIN" })]) });
  renderApp("/admin/users");
  expect(await screen.findByText("This is your account.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Block/ })).toBeNull();
});

test.each([
  ["last_admin", 409, "This is the last active administrator"],
  ["cannot_block_self", 409, "You can't block your own account."],
  ["not_found", 404, "This account no longer exists."],
  ["forbidden", 403, "Your account can't manage users any more."],
])(
  "block refusal %s is explained and the dialog can only be closed",
  async (code, status, text) => {
    signInAs(admin);
    route({
      [USERS]: () => page([account("eve", { role: "ADMIN" })]),
      [`POST ${USERS}/id-eve/block`]: () => json(status, { code, status }),
    });
    renderApp("/admin/users");

    await userEvent.click(await screen.findByRole("button", { name: "Block @eve" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Reason"), "Test");
    await userEvent.click(within(dialog).getByRole("button", { name: "Block" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
    expect(within(dialog).queryByRole("button", { name: "Block" })).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => {
      expect(callsTo(USERS).length).toBeGreaterThanOrEqual(2);
    });
  },
);

test("US-038 AC4 the content log pages by cursor and links to moderated content", async () => {
  signInAs(admin);
  route({
    [CONTENT_LOG]: (call) =>
      call.query.get("cursor") === "c2"
        ? json(200, {
            items: [
              {
                id: "m2",
                action: "restore",
                admin: null,
                admin_id: "a0",
                reason: null,
                target_id: "comment-9",
                target_type: "comment",
                created_at: "2026-11-01T10:00:00Z",
              },
            ],
            next_cursor: null,
          })
        : json(200, {
            items: [
              {
                id: "m1",
                action: "hide",
                admin: {
                  user_id: admin.id,
                  username: "ada",
                  display_name: "Ada",
                  avatar_url: null,
                },
                admin_id: admin.id,
                reason: "Spam link",
                target_id: "post-1",
                target_type: "post",
                created_at: "2026-11-02T10:00:00Z",
              },
            ],
            next_cursor: "c2",
          }),
  });
  renderApp("/admin/content-log");

  expect(await screen.findByRole("link", { name: "a post" })).toHaveAttribute(
    "href",
    "/posts/post-1",
  );
  expect(screen.getByText("Reason: Spam link")).toBeInTheDocument();
  expect(callsTo(CONTENT_LOG)[0]?.query.get("limit")).toBe("20");
  await userEvent.click(screen.getByRole("button", { name: "Show older actions" }));
  expect(await screen.findByText("a comment")).toBeInTheDocument();
  expect(screen.getByText(/a former admin/)).toBeInTheDocument();
  expect(callsTo(CONTENT_LOG).at(-1)?.query.get("cursor")).toBe("c2");
  expect(screen.queryByRole("button", { name: "Show older actions" })).toBeNull();
});

test("US-039 AC3 the account log is separate and pages by cursor", async () => {
  signInAs(admin);
  route({
    [ACCOUNT_LOG]: (call) =>
      json(200, {
        items: [
          {
            id: call.query.get("cursor") ?? "l1",
            action: call.query.get("cursor") === null ? "block" : "unblock",
            admin_id: admin.id,
            admin_username: "ada",
            account_id: "id-bob",
            account_username: "bob",
            reason: call.query.get("cursor") === null ? "Spam" : null,
            created_at: "2026-11-02T10:00:00Z",
          },
        ],
        next_cursor: call.query.get("cursor") === null ? "l2" : null,
      }),
  });
  renderApp("/admin/account-log");

  expect(await screen.findByText("Blocked")).toBeInTheDocument();
  expect(screen.getByText("Reason: Spam")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Show older actions" }));
  expect(await screen.findByText("Unblocked")).toBeInTheDocument();
  expect(callsTo(CONTENT_LOG)).toHaveLength(0);
});

test("admin data from one session is never shown to the next one", async () => {
  signInAs(admin);
  route({
    [USERS]: (call) =>
      call.authorization === `Bearer ${jwt(admin.id)}`
        ? page([account("secret")])
        : json(403, { code: "forbidden", status: 403 }),
  });
  renderApp("/admin/users");
  expect(await screen.findByText("SECRET")).toBeInTheDocument();

  act(() => {
    endSession();
    setAccessToken(jwt(ann.id), 900);
    store.dispatch(signedIn(ann));
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("You don't have permission");
  expect(screen.queryByText("SECRET")).toBeNull();

  act(() => {
    endSession();
    setAccessToken(jwt("user-zed"), 900);
    store.dispatch(signedIn({ ...admin, id: "user-zed", username: "zed" }));
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(/permission/i);
  expect(screen.queryByText("SECRET")).toBeNull();
});

function delayed() {
  let release: (response: Response) => void = () => {};
  const promise = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { promise, release: (response: Response) => release(response) };
}

test("pending page requests keep old rows visibly stale with actions disabled", async () => {
  signInAs(admin);
  const pending = delayed();
  route({
    [USERS]: (call) =>
      call.query.get("page") === "2" ? pending.promise : page([account("first")], 21),
  });
  const { router } = renderApp("/admin/users");

  expect(await screen.findByRole("button", { name: "Block @first" })).toBeEnabled();
  await userEvent.click(screen.getByRole("link", { name: /Next/ }));

  expect(await screen.findByText(/Loading results for these filters/)).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Users" })).toHaveAttribute("aria-busy", "true");
  expect(screen.getByRole("button", { name: "Block @first" })).toBeDisabled();
  expect(router.state.location.search).toBe("?page=2");

  await act(async () => {
    pending.release(page([account("second")], 21, 2));
    await Promise.resolve();
  });
  expect(await screen.findByRole("button", { name: "Block @second" })).toBeEnabled();
  expect(screen.queryByText("FIRST")).toBeNull();
  expect(screen.getByRole("list", { name: "Users" })).not.toHaveAttribute("aria-busy");
});

test("back and forward show each URL's own results, never another page's actions", async () => {
  signInAs(admin);
  let slowFilter = delayed();
  route({
    [USERS]: (call) =>
      call.query.get("status") === "blocked" ? slowFilter.promise : page([account("active1")], 1),
  });
  const { router } = renderApp("/admin/users");
  await screen.findByRole("button", { name: "Block @active1" });

  await act(async () => {
    await router.navigate("/admin/users?status=blocked");
  });
  expect(screen.getByRole("button", { name: "Block @active1" })).toBeDisabled();
  await act(async () => {
    slowFilter.release(page([account("gone", { status: "blocked" })], 1));
    await Promise.resolve();
  });
  expect(await screen.findByRole("button", { name: "Unblock @gone" })).toBeEnabled();

  await act(async () => {
    await router.navigate(-1);
  });
  expect(await screen.findByRole("button", { name: "Block @active1" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Unblock @gone" })).toBeNull();

  slowFilter = delayed();
  await act(async () => {
    await router.navigate(1);
  });
  expect(router.state.location.search).toBe("?status=blocked");
  expect(await screen.findByRole("button", { name: "Unblock @gone" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Block @active1" })).toBeNull();
});

test.each([
  ["an active filter", "?status=active", "active", "Block", "block"],
  ["a blocked filter", "?status=blocked", "blocked", "Unblock", "unblock"],
])(
  "acting from %s keeps the feedback and focus when the row leaves the list",
  async (_label, search, status, verb, path) => {
    signInAs(admin);
    let acted = false;
    route({
      [USERS]: () =>
        acted
          ? page([account("other", { status })])
          : page([account("bob", { status }), account("other", { status })]),
      [`POST ${USERS}/id-bob/${path}`]: () => {
        acted = true;
        return new Response(null, { status: 204 });
      },
    });
    renderApp(`/admin/users${search}`);

    await userEvent.click(await screen.findByRole("button", { name: `${verb} @bob` }));
    const dialog = screen.getByRole("dialog");
    const reason = within(dialog).queryByLabelText("Reason");
    if (reason !== null) {
      await userEvent.type(reason, "Spam");
    }
    await userEvent.click(within(dialog).getByRole("button", { name: verb }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: `${verb} @bob` })).toBeNull();
    });
    const notice = screen.getByText(new RegExp(`^${verb}ed @bob\\.`));
    expect(notice).toHaveFocus();
    expect(screen.getByRole("button", { name: `${verb} @other` })).toBeInTheDocument();
  },
);

test("feedback stays when the last matching account leaves the list", async () => {
  signInAs(admin);
  let acted = false;
  route({
    [USERS]: () => (acted ? page([], 0) : page([account("bob")])),
    [`POST ${USERS}/id-bob/block`]: () => {
      acted = true;
      return new Response(null, { status: 204 });
    },
  });
  renderApp("/admin/users?status=active");

  await userEvent.click(await screen.findByRole("button", { name: "Block @bob" }));
  await userEvent.type(screen.getByLabelText("Reason"), "Spam");
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Block" }));

  expect(await screen.findByText("No matching users")).toBeInTheDocument();
  expect(screen.getByText("Blocked @bob. Their sessions were ended.")).toHaveFocus();
});

test("feedback stays when blocking empties the last page", async () => {
  signInAs(admin);
  let acted = false;
  route({
    [USERS]: () => (acted ? page([], 20, 2) : page([account("bob")], 21, 2)),
    [`POST ${USERS}/id-bob/block`]: () => {
      acted = true;
      return new Response(null, { status: 204 });
    },
  });
  renderApp("/admin/users?status=active&page=2");

  await userEvent.click(await screen.findByRole("button", { name: "Block @bob" }));
  await userEvent.type(screen.getByLabelText("Reason"), "Spam");
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Block" }));

  expect(await screen.findByText("This page is empty")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the last page" })).toHaveAttribute(
    "href",
    "/admin/users?status=active&page=1",
  );
  expect(screen.getByText("Blocked @bob. Their sessions were ended.")).toHaveFocus();
});
