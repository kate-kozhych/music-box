import { expect, test } from "@playwright/test";

import { createAccount, createPost, follow, uniqueName } from "./support/api";
import { logIn } from "./support/ui";

test.describe("NFR-024 flows 4 and 6: posts, follows and feeds", () => {
  test("a post with an album reaches a follower's home feed and the explore feed (US-027, US-030, US-031)", async ({
    page,
    browser,
    request,
  }) => {
    const author = await createAccount(request, "poster");
    const reader = await createAccount(request, "reader");
    await follow(request, reader, author.username);
    const text = `Spinning ${uniqueName("note")} tonight`;

    await logIn(page, author.username, author.password);
    await page.goto("/feed");
    const composer = page.getByRole("region", { name: "New post" });
    await composer.getByRole("textbox", { name: "What are you listening to?" }).fill(text);
    await composer.getByRole("searchbox", { name: "Album (optional)" }).fill("Mezzanine");
    await composer
      .getByRole("button", { name: /^Cover of Mezzanine by Massive Attack.*Attach$/ })
      .click();
    await composer.getByRole("button", { name: "Post", exact: true }).click();
    await expect(page.getByRole("region", { name: "Activity" }).getByText(text)).toBeVisible();

    const readerContext = await browser.newContext();
    const readerPage = await readerContext.newPage();
    await logIn(readerPage, reader.username, reader.password);
    await readerPage.goto("/feed");
    const item = readerPage.getByRole("article").filter({ hasText: text });
    await expect(item).toBeVisible();
    await expect(item.getByRole("link", { name: "Mezzanine", exact: true })).toBeVisible();

    await readerPage.goto("/explore");
    await expect(readerPage.getByRole("article").filter({ hasText: text })).toBeVisible();
    await readerContext.close();
  });

  test("following and unfollowing changes the home feed (US-010, US-030)", async ({
    page,
    request,
  }) => {
    const author = await createAccount(request, "followed");
    const reader = await createAccount(request, "fan");
    const text = `Only for followers ${uniqueName("p")}`;
    await createPost(request, author, text);
    await logIn(page, reader.username, reader.password);

    await page.goto("/feed");
    await expect(page.getByText("Your feed is empty")).toBeVisible();
    await expect(page.getByText(text)).toHaveCount(0);

    await page.goto(`/u/${author.username}`);
    await page.getByRole("button", { name: `Follow ${author.displayName}` }).click();
    await expect(
      page.getByRole("button", { name: `Unfollow ${author.displayName}` }),
    ).toBeVisible();
    await page.goto("/feed");
    await expect(page.getByText(text)).toBeVisible();

    await page.goto(`/u/${author.username}`);
    await page.getByRole("button", { name: `Unfollow ${author.displayName}` }).click();
    await expect(page.getByRole("button", { name: `Follow ${author.displayName}` })).toBeVisible();
    await page.goto("/feed");
    await expect(page.getByText("Your feed is empty")).toBeVisible();
    await expect(page.getByText(text)).toHaveCount(0);
  });

  test("a guest can read explore but the home feed asks them to log in", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();
    await expect(page.getByRole("article").first()).toBeVisible();

    await page.goto("/feed");
    await expect(page.getByRole("link", { name: "Log in" }).first()).toBeVisible();
    await expect(page.getByRole("region", { name: "New post" })).toHaveCount(0);
  });

  test("another user's post offers no edit or delete, and its edit page refuses", async ({
    page,
    request,
  }) => {
    const author = await createAccount(request, "pauthor");
    const other = await createAccount(request, "pother");
    const post = await createPost(request, author, "Not yours to edit");
    await logIn(page, other.username, other.password);

    await page.goto(`/posts/${post.id}`);
    await expect(page.getByText("Not yours to edit")).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit post" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete post" })).toHaveCount(0);

    await page.goto(`/posts/${post.id}/edit`);
    await expect(page.getByText("Only the author can edit a post.")).toBeVisible();
  });

  test("a deleted post is gone for its readers", async ({ page, request }) => {
    const author = await createAccount(request, "deleter");
    const post = await createPost(request, author, "Short-lived post");
    await logIn(page, author.username, author.password);
    await page.goto(`/posts/${post.id}`);

    await page.getByRole("button", { name: "Delete post" }).click();
    await page
      .getByRole("group", { name: "Confirm deletion" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page).not.toHaveURL(new RegExp(post.id));

    await page.goto(`/posts/${post.id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  });
});
