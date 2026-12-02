import { expect, test } from "@playwright/test";

import { commentOnPost, createAccount, createPost, likePost, waitForUnread } from "./support/api";
import { logIn } from "./support/ui";

test.describe("NFR-024 flow 5: likes, comments and notifications", () => {
  test("a like and a comment notify the author, who reads one and then all (US-032…US-037)", async ({
    page,
    browser,
    request,
  }) => {
    const author = await createAccount(request, "notified");
    const fan = await createAccount(request, "liker");
    const post = await createPost(request, author, "Tell me what you think");

    const fanContext = await browser.newContext();
    const fanPage = await fanContext.newPage();
    await logIn(fanPage, fan.username, fan.password);
    await fanPage.goto(`/posts/${post.id}`);
    const likeButton = fanPage.getByRole("button", { name: /^Like .*'s post, 0 likes$/ });
    await likeButton.click();
    await expect(fanPage.getByRole("button", { name: /'s post, 1 like$/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await fanPage.getByRole("textbox", { name: "Add a comment" }).fill("Great pick!");
    await fanPage.getByRole("button", { name: "Post comment" }).click();
    await expect(fanPage.getByRole("region", { name: "Comments (1)" })).toContainText(
      "Great pick!",
    );
    await fanContext.close();

    await waitForUnread(request, author, 2);
    await logIn(page, author.username, author.password);
    await expect(
      page.getByRole("link", { name: /^Notifications , 2 unread notifications$/ }),
    ).toBeVisible();
    await page.goto("/notifications");
    const rows = page.getByRole("region", { name: "All notifications" }).getByRole("listitem");
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: `${fan.displayName} liked your post` })).toBeVisible();
    await expect(
      rows.filter({ hasText: `${fan.displayName} commented on your post` }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: `Mark as read : ${fan.displayName} liked your post` })
      .click();
    await expect(page.getByText("You have 1 unread notification.")).toBeVisible();

    await page.getByRole("button", { name: "Mark all as read" }).click();
    await expect(page.getByText("Marked everything up to now as read.")).toBeVisible();
    await expect(page.getByRole("link", { name: /unread notifications?$/ })).toHaveCount(0);
  });

  test("opening a notification marks it read and leads to the content", async ({
    page,
    request,
  }) => {
    const author = await createAccount(request, "opener");
    const fan = await createAccount(request, "commenter");
    const post = await createPost(request, author, "Open me from the inbox");
    await commentOnPost(request, fan, post.id, "Opened via notification");
    await likePost(request, fan, post.id);
    await waitForUnread(request, author, 2);
    await logIn(page, author.username, author.password);
    await page.goto("/notifications");

    await page
      .getByRole("link", { name: new RegExp(`^${fan.displayName} commented on your post`) })
      .click();

    await expect(page).toHaveURL(new RegExp(`/posts/${post.id}`));
    await expect(page.getByText("Opened via notification")).toBeVisible();
    await page.goto("/notifications");
    await expect(page.getByText("You have 1 unread notification.")).toBeVisible();
  });

  test("an empty comment is refused", async ({ page, request }) => {
    const author = await createAccount(request, "quiet");
    const post = await createPost(request, author, "Nothing to say?");
    await logIn(page, author.username, author.password);
    await page.goto(`/posts/${post.id}`);

    await page.getByRole("button", { name: "Post comment" }).click();

    await expect(page.getByText("A comment can't be empty.")).toBeVisible();
    await expect(page.getByRole("region", { name: "Comments (0)" })).toBeVisible();
  });
});
