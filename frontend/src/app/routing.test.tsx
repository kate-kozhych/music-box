import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { getAccessToken } from "@/api/tokenStore";
import { safeReturnPath } from "@/app/routing/returnTo";
import { store } from "@/app/store";
import { restoreUnavailable } from "@/features/auth/authSlice";
import { callsTo, json, jwt, serve } from "@/test/http";
import { attribution } from "@/test/catalog";
import { admin, ann, renderApp, resetSession, signIn } from "@/test/renderApp";

const album = {
  id: "a1",
  mbid: "217ae580-5ebf-4f6c-8d59-f501525c8340",
  title: "Windowlicker",
  artist_credit: "Aphex Twin",
  year: 1999,
  type: "EP",
  cover_url: null,
  average: 4.5,
  rating_count: 2,
};

const discover = { items: [album], page: 1, size: 24, total: 1, attribution };

beforeEach(() => {
  resetSession();
  serve(({ url }) => (url === "/api/v1/discover/albums" ? json(200, discover) : json(404)));
});

test("US-041 guests browse Discover with live albums and offline sleeves", async () => {
  renderApp("/");

  expect(screen.getByRole("heading", { level: 1, name: "musicbox" })).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: /Windowlicker/ })).toHaveAttribute(
    "href",
    "/albums/a1",
  );
  expect(screen.getByRole("img", { name: "Cover of Windowlicker by Aphex Twin" })).toHaveAttribute(
    "data-placeholder",
    "offline",
  );
  expect(screen.getAllByRole("link", { name: "Log in" }).length).toBeGreaterThan(0);
  expect(screen.queryByRole("link", { name: "Feed" })).toBeNull();
});

test("an unrated catalog is not presented as community popularity", async () => {
  serve(() => json(200, { ...discover, items: [{ ...album, average: null, rating_count: 0 }] }));
  renderApp("/");

  expect(await screen.findByText("No ratings yet")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "From the catalog" })).toBeInTheDocument();
  expect(screen.queryByText(/Popular on musicbox/)).toBeNull();
});

test("rated albums are presented as popular", async () => {
  renderApp("/");

  expect(await screen.findByRole("heading", { name: "Popular on musicbox" })).toBeInTheDocument();
});

test("US-043 a failed list offers a retry", async () => {
  serve(() => json(503, { code: "service_unavailable", status: 503 }));
  renderApp("/");

  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side");
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});

test("US-043 AC4 catalog outages use the documented message", async () => {
  serve(() => json(503, { code: "catalog_unavailable", status: 503 }));
  renderApp("/");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Music catalog temporarily unavailable",
  );
});

test.each(["/notifications", "/settings", "/admin", "/diary"])(
  "US-003 AC7 guests opening %s are sent to login with the return URL",
  async (path) => {
    const { router } = renderApp(`${path}?tab=x`);

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(new URLSearchParams(router.state.location.search).get("next")).toBe(`${path}?tab=x`);
  },
);

test("US-002 a successful login returns to the requested page", async () => {
  serve(({ url }) =>
    url === "/api/v1/auth/login"
      ? json(200, { user: ann, access_token: jwt(ann.id), expires_in: 900 })
      : json(404),
  );
  const { router } = renderApp("/login?next=%2Fnotifications");

  await userEvent.type(await screen.findByLabelText("Username or email"), "ann");
  await userEvent.type(screen.getByLabelText("Password"), "Secret123");
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/notifications");
  });
  expect(store.getState().auth.user?.username).toBe("ann");
  expect(getAccessToken()).toBe(jwt(ann.id));
});

test("US-002 wrong credentials show one error and are never retried or refreshed", async () => {
  serve(() => json(401, { code: "invalid_credentials", status: 401 }));
  renderApp("/login");

  await userEvent.type(await screen.findByLabelText("Username or email"), "ann");
  await userEvent.type(screen.getByLabelText("Password"), "wrong");
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("is not right");
  expect(callsTo("/api/v1/auth/login")).toHaveLength(1);
  expect(callsTo("/api/v1/auth/refresh")).toHaveLength(0);
  expect(store.getState().auth.user).toBeNull();
});

test("US-001 validation errors are shown inline and linked to their fields", async () => {
  renderApp("/register");

  await userEvent.type(await screen.findByLabelText("Username"), "ab");
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));

  const field = screen.getByLabelText("Username");
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(field).toHaveAccessibleDescription(/Use 3–30 letters, digits or underscores\./);
  expect(callsTo("/api/v1/auth/register")).toHaveLength(0);
});

test("US-001 server field errors are mapped onto the form", async () => {
  serve(() => json(409, { code: "username_taken", status: 409, errors: [] }));
  renderApp("/register");

  await userEvent.type(await screen.findByLabelText("Username"), "ann");
  await userEvent.type(screen.getByLabelText("Display name"), "Ann");
  await userEvent.type(screen.getByLabelText("Email"), "ann@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "Secret123");
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByText("That username is taken.")).toBeInTheDocument();
});

test("signed-in users are redirected away from login", async () => {
  signIn(ann);
  const { router } = renderApp("/login?next=%2Fsettings");

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/settings");
  });
});

test("the diary shortcut opens the signed-in user's diary", async () => {
  signIn(ann);
  const { router } = renderApp("/diary");

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/u/ann/diary");
  });
});

test("P-matrix users without the Admin role get a permission message", async () => {
  signIn(ann);
  renderApp("/admin");

  expect(await screen.findByRole("alert")).toHaveTextContent("You don't have permission");
  expect(
    screen.getByRole("heading", { level: 1, name: "You don't have permission" }),
  ).toBeInTheDocument();
});

test("Admins reach the admin area and see it in their account menu", async () => {
  signIn(admin);
  renderApp("/admin");

  expect(await screen.findByRole("heading", { level: 1, name: "Moderation" })).toBeInTheDocument();
  expect(await screen.findByRole("heading", { level: 2, name: "Users" })).toBeInTheDocument();
  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1, name: "Moderation" })).toHaveFocus();
  });
  await userEvent.click(screen.getByRole("button", { name: /account menu/ }));
  expect(screen.getByRole("link", { name: "Admin moderation" })).toBeInTheDocument();
});

test("a session that could not be restored is not mistaken for a sign-out", async () => {
  store.dispatch(restoreUnavailable());
  const { router } = renderApp("/notifications");

  expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't restore your session");
  expect(router.state.location.pathname).toBe("/notifications");
});

test.each(["/nowhere", "/u/ann/favourites"])("US-043 %s shows the not-found page", (path) => {
  renderApp(path);

  expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
});

test("US-042 the skip link is the first focusable element", async () => {
  renderApp("/explore");

  await userEvent.tab();

  expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveFocus();
});

test("US-042 the account menu closes on Escape and returns focus", async () => {
  signIn(ann);
  renderApp("/feed");
  const button = screen.getByRole("button", { name: /account menu/ });

  await userEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  await userEvent.keyboard("{Escape}");

  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button).toHaveFocus();
});

test("logging out from the menu ends the session and returns to Discover", async () => {
  signIn(ann);
  serve(() => new Response(null, { status: 204 }));
  const { router } = renderApp("/notifications");

  await userEvent.click(await screen.findByRole("button", { name: /account menu/ }));
  await act(async () => {
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
  });

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/");
  });
  expect(store.getState().auth.user).toBeNull();
  expect(callsTo("/api/v1/auth/logout")).toHaveLength(1);
});

test.each([
  ["https://evil.example", "/"],
  ["//evil.example/path", "/"],
  ["/\\evil.example", "/"],
  ["/login?next=/feed", "/"],
  ["/register", "/"],
  [null, "/"],
  ["/u/ann/diary?x=1#top", "/u/ann/diary?x=1#top"],
])("return URL %s resolves to %s", (raw, expected) => {
  expect(safeReturnPath(raw)).toBe(expected);
});

test("US-030 AC9 guests opening the home feed get the explore feed instead", async () => {
  serve(() => json(200, { items: [], next_cursor: null }));
  const { router } = renderApp("/feed");

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/explore");
  });
});
