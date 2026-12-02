import { expect, test } from "@playwright/test";

import {
  commentOnPost,
  createAccount,
  createPost,
  findAlbum,
  likePost,
  unreadCount,
  waitForUnread,
} from "./support/api";
import { canControlStack, compose } from "./support/stack";
import { accountMenu, logIn } from "./support/ui";

test.describe("Failure and recovery in the browser (mocked responses)", () => {
  test("a Notification outage shows an error on its page while the rest keeps working", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "outage");
    await logIn(page, user.username, user.password);
    await page.route("**/api/v1/notifications**", (route) =>
      route.fulfill({ status: 503, contentType: "application/problem+json", body: "{}" }),
    );

    await page.goto("/notifications");
    await expect(page.getByText("Something went wrong on our side")).toBeVisible();
    await page.goto("/feed");
    await expect(page.getByRole("heading", { level: 1, name: "Home feed" })).toBeVisible();
    await expect(page.getByRole("region", { name: "New post" })).toBeVisible();

    await page.unroute("**/api/v1/notifications**");
    await page.goto("/notifications");
    await expect(page.getByText("No notifications yet")).toBeVisible();
  });

  test("a page that fails to load offers a retry that recovers", async ({ page, request }) => {
    const author = await createAccount(request, "retry");
    const post = await createPost(request, author, "Loaded on the second try");
    let failures = 1;
    await page.route(`**/api/v1/posts/${post.id}`, async (route) => {
      if (failures > 0) {
        failures -= 1;
        await route.fulfill({ status: 503, body: "" });
        return;
      }
      await route.continue();
    });

    await page.goto(`/posts/${post.id}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Something went wrong on our side" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Retry" }).click();

    await expect(page.getByText("Loaded on the second try")).toBeVisible();
  });

  test("a failed rating is reported and not shown as saved", async ({ page, request }) => {
    const user = await createAccount(request, "badsave");
    const album = await findAlbum(request, "Tago Mago");
    await logIn(page, user.username, user.password);
    await page.route("**/api/v1/albums/*/rating", (route) =>
      route.fulfill({ status: 500, body: "" }),
    );
    await page.goto(`/albums/${album.id}`);
    const activity = page.getByRole("region", { name: "Your activity" });

    const radio = activity.getByRole("radio", { name: "2.0 stars" });
    await radio.focus();
    await radio.press("Space");

    await expect(activity.getByRole("alert")).toBeVisible();
    await page.unroute("**/api/v1/albums/*/rating");
    await page.reload();
    await expect(
      page
        .getByRole("region", { name: "Your activity" })
        .getByRole("group", { name: "Your rating: no rating" }),
    ).toBeVisible();
  });

  test("a post lost to a network failure keeps the draft for another try", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "offline");
    await logIn(page, user.username, user.password);
    await page.goto("/feed");
    const composer = page.getByRole("region", { name: "New post" });
    const box = composer.getByRole("textbox", { name: "What are you listening to?" });
    await box.fill("Draft that survives a dropped connection");
    await page.route("**/api/v1/posts", (route) => route.abort("internetdisconnected"));

    await composer.getByRole("button", { name: "Post", exact: true }).click();

    await expect(composer.getByText("Can't reach musicbox")).toBeVisible();
    await expect(box).toHaveValue("Draft that survives a dropped connection");
    await page.unroute("**/api/v1/posts");
    await composer.getByRole("button", { name: "Post", exact: true }).click();
    await expect(
      page
        .getByRole("region", { name: "Activity" })
        .getByText("Draft that survives a dropped connection"),
    ).toBeVisible();
    await expect(box).toHaveValue("");
  });

  test("an expired access token is refreshed without interrupting the user", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "refresh");
    await logIn(page, user.username, user.password);
    let expired = 1;
    await page.route("**/api/v1/feed?**", async (route) => {
      if (expired > 0) {
        expired -= 1;
        await route.fulfill({ status: 401, body: "" });
        return;
      }
      await route.continue();
    });
    const refreshed = page.waitForResponse(
      (response) => response.url().endsWith("/api/v1/auth/refresh") && response.ok(),
    );

    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Feed" })
      .click();

    await refreshed;
    await expect(page.getByText("Your feed is empty")).toBeVisible();
    await expect(accountMenu(page, user.displayName)).toBeVisible();
  });

  test("an ended session signs the user out and guards private pages", async ({
    page,
    context,
    request,
  }) => {
    const user = await createAccount(request, "expired");
    await logIn(page, user.username, user.password);
    await context.clearCookies();
    await page.route("**/api/v1/feed?**", (route) => route.fulfill({ status: 401, body: "" }));

    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Feed" })
      .click();

    await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(accountMenu(page, user.displayName)).toBeHidden();
    await page.goto("/notifications");
    await expect(page).toHaveURL(/\/login\?next=%2Fnotifications$/);
  });
});

function replayedEventIds(label: string): string[] {
  const script = [
    "import json, uuid",
    "from musicbox_core.apps.platform.models import OutboxEvent",
    "ids = {str(e.event_id) for e in OutboxEvent.objects.all()}",
    `copies = [str(uuid.uuid5(e.event_id, ${JSON.stringify(label)})) for e in OutboxEvent.objects.all() if e.event_id.version == 7]`,
    "print(json.dumps(sorted(c for c in copies if c in ids)))",
  ].join("\n");
  const output = compose("exec", "-T", "core-worker", "python", "manage.py", "shell", "-c", script);
  return JSON.parse(output.trim().split("\n").at(-1) ?? "[]") as string[];
}

function processedCount(ids: string[]): number {
  const query = `print(db.processed_events.countDocuments({ _id: { $in: ${JSON.stringify(ids)} } }))`;
  const output = compose(
    "exec",
    "-T",
    "mongo",
    "sh",
    "-c",
    'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" ' +
      `--authenticationDatabase admin notifications --eval '${query}'`,
  );
  return Number(output.trim().split("\n").at(-1));
}

test.describe("Failure and recovery on the real stack", () => {
  test.skip(!canControlStack, "needs E2E_COMPOSE_PROJECT naming a disposable Compose project");
  test.describe.configure({ mode: "serial" });

  test("events published while Notification is down arrive after it restarts (NFR-079)", async ({
    page,
    request,
  }) => {
    const author = await createAccount(request, "down");
    const fan = await createAccount(request, "during");
    const post = await createPost(request, author, "Liked while Notification is down");
    await logIn(page, author.username, author.password);

    compose("stop", "notification");
    try {
      await likePost(request, fan, post.id);
      await commentOnPost(request, fan, post.id, "Commented during the outage");
      await page.goto("/notifications");
      await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
      await expect(
        page.getByText(/Something went wrong|Can't reach musicbox/).first(),
      ).toBeVisible();
      await page.goto(`/posts/${post.id}`);
      await expect(page.getByText("Commented during the outage")).toBeVisible();
    } finally {
      compose("start", "notification");
    }

    await waitForUnread(request, author, 2, 60_000);
    await page.goto("/notifications");
    await expect(page.getByText("You have 2 unread notifications.")).toBeVisible();
  });

  test("replayed events are delivered again without duplicate notifications", async ({
    request,
  }) => {
    const author = await createAccount(request, "replay");
    const fan = await createAccount(request, "replayer");
    const post = await createPost(request, author, "Replay target");
    await likePost(request, fan, post.id);
    await commentOnPost(request, fan, post.id, "Replay comment");
    await waitForUnread(request, author, 2);

    const label = `e2e-${Date.now()}`;
    const output = compose(
      "exec",
      "-T",
      "core-worker",
      "python",
      "manage.py",
      "replay_events",
      "--until",
      new Date().toISOString(),
      "--label",
      label,
      "--apply",
    );
    const queued = Number(/Queued (\d+) of \d+ events\./.exec(output)?.[1] ?? "0");
    expect(queued, output).toBeGreaterThanOrEqual(2);

    const copies = replayedEventIds(label);
    expect(copies).toHaveLength(queued);
    await expect
      .poll(() => processedCount(copies), { timeout: 60_000, message: "replayed events consumed" })
      .toBe(queued);
    await expect.poll(() => unreadCount(request, author), { timeout: 5_000 }).toBe(2);
  });
});
