import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { getAccessToken, setAccessToken } from "@/api/tokenStore";
import { store } from "@/app/store";
import { avatarBody } from "@/features/settings/settingsForms";
import { callsTo, json, jwt, serve } from "@/test/http";
import { ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const EMAIL_PREFERENCES = "/api/v1/notifications/email-preferences";

const account = {
  id: ann.id,
  username: "ann",
  display_name: "Ann",
  email: "ann@example.com",
  bio: "",
  avatar_url: null,
  role: "USER",
  created_at: "2026-10-01T00:00:00Z",
};

beforeEach(() => {
  resetSession();
  signIn(ann);
  setAccessToken(jwt(ann.id), 900);
});

function serveAccount(extra: (url: string, method: string) => Response | null = () => null) {
  serve((call) => {
    const answer = extra(call.url, call.method);
    if (answer !== null) {
      return answer;
    }
    if (call.url === EMAIL_PREFERENCES && call.method === "GET") {
      return json(200, { follow_email_enabled: true });
    }
    return call.url === "/api/v1/account" && call.method === "GET"
      ? json(200, account)
      : json(404, { code: "not_found", status: 404 });
  });
}

function serveEmailPreference(putStatus = 200) {
  let enabled = true;
  serveAccount((url, method) => {
    if (url !== EMAIL_PREFERENCES) {
      return null;
    }
    if (method === "PUT") {
      const call = callsTo(EMAIL_PREFERENCES).at(-1);
      if (putStatus !== 200) {
        return json(putStatus, { code: "service_unavailable", status: putStatus });
      }
      enabled = (JSON.parse(call?.body ?? "{}") as { follow_email_enabled: boolean })
        .follow_email_enabled;
    }
    return json(200, { follow_email_enabled: enabled });
  });
}

function emailPuts(): unknown[] {
  return callsTo(EMAIL_PREFERENCES)
    .filter((call) => call.method === "PUT")
    .map((call) => JSON.parse(call.body ?? "{}"));
}

test("US-005 saving the profile updates the signed-in name without waiting for Core", async () => {
  serveAccount((url, method) =>
    url === "/api/v1/account" && method === "PATCH"
      ? json(200, { ...account, display_name: "Ann B.", bio: "Jazz" })
      : null,
  );
  renderApp("/settings");

  const name = await screen.findByLabelText("Display name", {}, { timeout: 3000 });
  await userEvent.clear(name);
  await userEvent.type(name, "Ann B.");
  await userEvent.type(screen.getByLabelText("Bio"), "Jazz");
  await userEvent.click(screen.getByRole("button", { name: "Save profile" }));

  expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
  const patch = callsTo("/api/v1/account").find((call) => call.method === "PATCH");
  expect(JSON.parse(patch?.body ?? "{}")).toEqual({
    display_name: "Ann B.",
    bio: "Jazz",
  });
  expect(store.getState().auth.user?.display_name).toBe("Ann B.");
});

test("US-005 AC2 an over-long bio is caught before saving", async () => {
  serveAccount();
  renderApp("/settings");

  await userEvent.click(await screen.findByLabelText("Bio"));
  await userEvent.paste("x".repeat(301));
  await userEvent.click(screen.getByRole("button", { name: "Save profile" }));

  expect(screen.getByLabelText("Bio")).toHaveAccessibleDescription(/Use at most 300 characters/);
  expect(callsTo("/api/v1/account").filter((call) => call.method === "PATCH")).toHaveLength(0);
});

test("US-006 an avatar is uploaded as multipart form data and shown in the session", async () => {
  serveAccount((url, method) =>
    url === "/api/v1/account/avatar" && method === "PUT"
      ? json(200, { avatar_url: "/media/avatars/new.png" })
      : null,
  );
  renderApp("/settings");
  const file = new File([new Uint8Array([137, 80, 78, 71])], "me.png", { type: "image/png" });

  await userEvent.upload(await screen.findByLabelText("Avatar image"), file);

  expect(await screen.findByText("Avatar updated.")).toBeInTheDocument();
  expect(callsTo("/api/v1/account/avatar")[0]?.method).toBe("PUT");
  const body = avatarBody(file);
  expect(body).toBeInstanceOf(FormData);
  expect((body as unknown as FormData).get("file")).toBe(file);
  expect(store.getState().auth.user?.avatar_url).toBe("/media/avatars/new.png");
});

test("US-006 AC2/AC3 unsupported or oversized files are refused before upload", async () => {
  serveAccount();
  renderApp("/settings");
  const input = await screen.findByLabelText("Avatar image");

  await userEvent.upload(input, new File(["<svg/>"], "x.svg", { type: "image/svg+xml" }), {
    applyAccept: false,
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("Choose a JPEG, PNG or WebP image.");

  const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
  await userEvent.upload(input, big);
  expect(await screen.findByRole("alert")).toHaveTextContent("2 MB or less");
  expect(callsTo("/api/v1/account/avatar")).toHaveLength(0);
});

test("US-008 AC2 a wrong current password is reported on its field", async () => {
  serveAccount((url) =>
    url === "/api/v1/account/password"
      ? json(403, { code: "invalid_current_password", status: 403 })
      : null,
  );
  renderApp("/settings");

  await userEvent.type(await screen.findByLabelText("Current password"), "Wrong1234");
  await userEvent.type(screen.getByLabelText("New password"), "Better456");
  await userEvent.type(screen.getByLabelText("Repeat new password"), "Better456");
  await userEvent.click(screen.getByRole("button", { name: "Change password" }));

  expect(await screen.findByText("That isn't your current password.")).toBeInTheDocument();
  expect(getAccessToken()).toBe(jwt(ann.id));
  expect(store.getState().auth.user?.id).toBe(ann.id);
});

test("US-008 AC3 a new password must differ and match its confirmation", async () => {
  serveAccount();
  renderApp("/settings");

  await userEvent.type(await screen.findByLabelText("Current password"), "Secret123");
  await userEvent.type(screen.getByLabelText("New password"), "Secret123");
  await userEvent.type(screen.getByLabelText("Repeat new password"), "Other1234");
  await userEvent.click(screen.getByRole("button", { name: "Change password" }));

  expect(screen.getByText("Choose a password different from the current one.")).toBeInTheDocument();
  expect(screen.getByText("The passwords don't match.")).toBeInTheDocument();
  expect(callsTo("/api/v1/account/password")).toHaveLength(0);
});

test("US-009 deleting the account needs confirmation, then ends the session", async () => {
  serveAccount((url, method) =>
    url === "/api/v1/account" && method === "DELETE" ? new Response(null, { status: 204 }) : null,
  );
  const { router } = renderApp("/settings");

  await userEvent.type(await screen.findByLabelText("Confirm with your password"), "Secret123");
  await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));
  expect(screen.getByText(/Confirm that you understand/)).toBeInTheDocument();
  expect(callsTo("/api/v1/account").filter((call) => call.method === "DELETE")).toHaveLength(0);

  await userEvent.click(screen.getByLabelText(/I understand/));
  await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));

  await waitFor(() => {
    expect(getAccessToken()).toBeNull();
  });
  expect(router.state.location.pathname).toBe("/");
  expect(store.getState().auth.user).toBeNull();
});

test("US-009 AC3 the last admin is told why deletion failed", async () => {
  serveAccount((url, method) =>
    url === "/api/v1/account" && method === "DELETE"
      ? json(409, { code: "last_admin", status: 409 })
      : null,
  );
  renderApp("/settings");

  await userEvent.type(await screen.findByLabelText("Confirm with your password"), "Secret123");
  await userEvent.click(screen.getByLabelText(/I understand/));
  await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("last active admin");
  expect(store.getState().auth.user?.id).toBe(ann.id);
});

test("US-006 AC3 a file the server rejects by content is explained", async () => {
  serveAccount((url) =>
    url === "/api/v1/account/avatar"
      ? json(422, { code: "unsupported_media_type", status: 422 })
      : null,
  );
  renderApp("/settings");
  const file = new File(["MZ"], "renamed.png", { type: "image/png" });

  await userEvent.upload(await screen.findByLabelText("Avatar image"), file);

  expect(await screen.findByRole("alert")).toHaveTextContent("isn't a JPEG, PNG or WebP image");
});

test("P04 guests cannot open settings and keep the return URL", async () => {
  resetSession();
  serve(() => json(401, { code: "token_invalid", status: 401 }));
  const { router } = renderApp("/settings");

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/login");
  });
  expect(new URLSearchParams(router.state.location.search).get("next")).toBe("/settings");
  expect(callsTo("/api/v1/account")).toHaveLength(0);
});

test("US-048 AC9 the new-follower email is on by default and can be turned off and on again", async () => {
  serveEmailPreference();
  renderApp("/settings");

  const toggle = await screen.findByRole(
    "checkbox",
    { name: "Email me when someone follows me" },
    { timeout: 3000 },
  );
  expect(toggle).toBeChecked();

  await userEvent.click(toggle);

  expect(await screen.findByText("New-follower emails are off.")).toBeInTheDocument();
  await waitFor(() => {
    expect(toggle).not.toBeChecked();
  });

  await userEvent.click(toggle);

  expect(await screen.findByText("New-follower emails are on.")).toBeInTheDocument();
  await waitFor(() => {
    expect(toggle).toBeChecked();
  });
  expect(emailPuts()).toEqual([{ follow_email_enabled: false }, { follow_email_enabled: true }]);
});

test("US-043 a failed email setting change is reported and the setting stays on", async () => {
  serveEmailPreference(503);
  renderApp("/settings");
  const toggle = await screen.findByRole(
    "checkbox",
    { name: "Email me when someone follows me" },
    { timeout: 3000 },
  );

  await userEvent.click(toggle);

  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(toggle).toBeChecked();
  expect(emailPuts()).toEqual([{ follow_email_enabled: false }]);
});
