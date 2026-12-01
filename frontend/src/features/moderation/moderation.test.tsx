import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { endSession } from "@/api/baseQuery";
import { coreInvalidation } from "@/api/cacheTags";
import { setAccessToken } from "@/api/tokenStore";
import { albumSummary } from "@/test/catalog";
import { bobAuthor, comment, post } from "@/test/content";
import { callsTo, json, jwt, serve } from "@/test/http";
import type { RecordedCall } from "@/test/http";
import { admin, ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const POST = "/api/v1/posts/post-1";
const COMMENTS = "/api/v1/posts/post-1/comments";
const HIDE = "/api/v1/admin/moderation/posts/post-1/hide";
const RESTORE = "/api/v1/admin/moderation/posts/post-1/restore";

type Handlers = Record<string, (call: RecordedCall) => Response | Promise<Response>>;

function route(handlers: Handlers) {
  serve((call) => {
    const handler = handlers[`${call.method} ${call.url}`] ?? handlers[call.url];
    if (handler !== undefined) {
      return handler(call);
    }
    return call.url.endsWith("/comments") || call.url.includes("/notifications")
      ? json(200, { items: [], next_cursor: null, count: 0 })
      : json(404, { code: "not_found", status: 404 });
  });
}

function signInAs(user: typeof ann) {
  signIn(user);
  setAccessToken(jwt(user.id), 900);
}

function entry(extra: Record<string, unknown> = {}) {
  return {
    id: "entry-1",
    album: albumSummary(),
    user: bobAuthor,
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

beforeEach(() => {
  resetSession();
});

test.each([
  ["guests", null],
  ["signed-in users", ann],
])("US-038 %s see no moderation controls", async (_label, user) => {
  if (user !== null) {
    signInAs(user);
  }
  route({ [POST]: () => json(200, post()) });
  renderApp("/posts/post-1");

  expect(await screen.findByText("Spinning this all week")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Hide/ })).toBeNull();
});

test("US-038 AC1 an admin hides a post with a required reason and the page refreshes", async () => {
  signInAs(admin);
  let hidden = false;
  route({
    [POST]: () => json(200, post({ hidden, hidden_reason: hidden ? "Spam link" : null })),
    [`POST ${HIDE}`]: () => {
      hidden = true;
      return new Response(null, { status: 204 });
    },
  });
  renderApp("/posts/post-1");

  const opener = await screen.findByRole("button", { name: "Hide Bob's post" });
  await userEvent.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Hide Bob's post?" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Hide" }));
  expect(within(dialog).getByText("Give a reason before continuing.")).toBeInTheDocument();
  expect(within(dialog).getByLabelText("Reason")).toHaveAttribute("aria-invalid", "true");
  expect(within(dialog).getByLabelText("Reason")).toHaveFocus();
  expect(within(dialog).getByLabelText("Reason")).toHaveAccessibleDescription(
    /Give a reason before continuing/,
  );
  expect(callsTo(HIDE)).toHaveLength(0);

  await userEvent.type(within(dialog).getByLabelText("Reason"), "  Spam link  ");
  await userEvent.click(within(dialog).getByRole("button", { name: "Hide" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(JSON.parse(callsTo(HIDE)[0]?.body ?? "{}")).toEqual({ reason: "Spam link" });
  expect(await screen.findByText(/Hidden by a moderator: Spam link/)).toBeInTheDocument();
  expect(screen.getByText("Hid Bob's post.")).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Restore Bob's post" })).toHaveFocus();
  expect(callsTo(POST).length).toBeGreaterThanOrEqual(2);
});

test("US-038 AC2 restoring asks for confirmation and a conflict refreshes the state", async () => {
  signInAs(admin);
  let hidden = true;
  route({
    [POST]: () => json(200, post({ hidden, hidden_reason: hidden ? "Spam" : null })),
    [`POST ${RESTORE}`]: () => {
      hidden = false;
      return json(409, { code: "not_hidden", status: 409 });
    },
  });
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: "Restore Bob's post" }));
  const dialog = screen.getByRole("dialog", { name: "Restore Bob's post?" });
  expect(within(dialog).queryByLabelText("Reason")).toBeNull();
  await userEvent.click(within(dialog).getByRole("button", { name: "Restore" }));

  expect(await within(dialog).findByRole("alert")).toHaveTextContent("This is no longer hidden.");
  await userEvent.click(within(dialog).getByRole("button", { name: "Done" }));
  expect(await screen.findByRole("button", { name: "Hide Bob's post" })).toBeInTheDocument();
  expect(screen.queryByText(/Hidden by a moderator/)).toBeNull();
});

test("hide failures keep the dialog open with the reason and allow a retry", async () => {
  signInAs(admin);
  let attempts = 0;
  route({
    [POST]: () => json(200, post()),
    [`POST ${HIDE}`]: () => {
      attempts += 1;
      return attempts === 1
        ? json(503, { code: "service_unavailable", status: 503 })
        : new Response(null, { status: 204 });
    },
  });
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: "Hide Bob's post" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Reason"), "Off-topic");
  await userEvent.click(within(dialog).getByRole("button", { name: "Hide" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn't hide it");
  expect(within(dialog).getByLabelText("Reason")).toHaveValue("Off-topic");

  await userEvent.click(within(dialog).getByRole("button", { name: "Hide" }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(attempts).toBe(2);
});

test("a server reason error is shown on the field", async () => {
  signInAs(admin);
  route({
    [POST]: () => json(200, post()),
    [`POST ${HIDE}`]: () =>
      json(422, {
        code: "validation_failed",
        status: 422,
        errors: [{ field: "reason", code: "max_length", message: "Use at most 500 characters." }],
      }),
  });
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: "Hide Bob's post" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Reason"), "x");
  await userEvent.click(within(dialog).getByRole("button", { name: "Hide" }));
  expect(await within(dialog).findByText("Use at most 500 characters.")).toBeInTheDocument();
  expect(within(dialog).getByLabelText("Reason")).toHaveAttribute("aria-invalid", "true");
});

test("Escape closes the dialog and returns focus to its opener", async () => {
  signInAs(admin);
  route({ [POST]: () => json(200, post()) });
  renderApp("/posts/post-1");

  const opener = await screen.findByRole("button", { name: "Hide Bob's post" });
  await userEvent.click(opener);
  expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(opener).toHaveFocus();
});

test("US-038 admins hide individual comments from the comment list", async () => {
  signInAs(admin);
  route({
    [POST]: () => json(200, post({ comment_count: 1 })),
    [COMMENTS]: () => json(200, { items: [comment(1)], next_cursor: null }),
    "POST /api/v1/admin/moderation/comments/comment-1/hide": () =>
      new Response(null, { status: 204 }),
  });
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: "Hide Bob's comment" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Reason"), "Harassment");
  await userEvent.click(within(dialog).getByRole("button", { name: "Hide" }));
  await waitFor(() => {
    expect(callsTo("/api/v1/admin/moderation/comments/comment-1/hide")).toHaveLength(1);
  });
  await waitFor(() => {
    expect(callsTo(COMMENTS).length).toBeGreaterThanOrEqual(2);
  });
});

test("AZ-10 admins get moderation controls only for public diary entries", async () => {
  signInAs(admin);
  let visibility = "public";
  route({ "/api/v1/diary-entries/entry-1": () => json(200, entry({ visibility })) });
  const { unmount } = renderApp("/diary/entry-1");
  expect(await screen.findByRole("button", { name: "Hide Bob's diary entry" })).toBeInTheDocument();
  unmount();

  resetSession();
  signInAs({ ...admin, id: bobAuthor.user_id, username: "bob" });
  visibility = "private";
  renderApp("/diary/entry-1");
  expect(await screen.findByText("Late night")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Hide/ })).toBeNull();
});

test("a moderation result from an ended session is discarded", async () => {
  signInAs(admin);
  let release: (response: Response) => void = () => {};
  route({
    [POST]: () => json(200, post()),
    [`POST ${HIDE}`]: () =>
      new Promise<Response>((resolve) => {
        release = resolve;
      }),
  });
  renderApp("/posts/post-1");

  await userEvent.click(await screen.findByRole("button", { name: "Hide Bob's post" }));
  await userEvent.type(screen.getByLabelText("Reason"), "Spam");
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hide" }));
  await waitFor(() => {
    expect(callsTo(HIDE)).toHaveLength(1);
  });
  act(() => {
    endSession();
  });
  await act(async () => {
    release(json(503, { code: "service_unavailable", status: 503 }));
    await Promise.resolve();
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: /Hide/ })).toBeNull();
  expect(screen.queryByText(/Couldn't hide/)).toBeNull();
});

test("moderation invalidates every list that can show the content", () => {
  expect([...coreInvalidation.moderationHide].sort()).toEqual(
    ["catalog", "comments", "diary", "feed", "moderation", "posts", "profiles", "reviews"].sort(),
  );
  expect(coreInvalidation.moderationRestore).toEqual(coreInvalidation.moderationHide);
});
