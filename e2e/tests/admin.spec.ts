import { expect, test } from "@playwright/test";

import {
  ADMIN,
  createAccount,
  createPost,
  createReview,
  findAlbum,
  uniqueName,
} from "./support/api";
import { logIn } from "./support/ui";

const DEMO_BLEACH_REVIEW = "Sludgier than I remembered. Some great songs hiding under the fuzz.";

test.describe("NFR-024 flow 7: admin moderation", () => {
  test("an admin hides and restores a review; others see the effect (US-038)", async ({
    page,
    browser,
    request,
  }) => {
    const author = await createAccount(request, "hidden");
    const album = await findAlbum(request, "Bleach");
    const text = `Review that breaks the rules ${uniqueName("r")}`;
    const review = await createReview(request, author, album.id, text);
    await logIn(page, ADMIN.username, ADMIN.password);
    await page.goto(`/reviews/${review.id}`);

    await page.getByRole("button", { name: `Hide ${author.displayName}'s review` }).click();
    const dialog = page.getByRole("dialog", { name: `Hide ${author.displayName}'s review?` });
    await dialog.getByRole("textbox", { name: "Reason" }).fill("Off topic");
    await dialog.getByRole("button", { name: "Hide", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Hidden by a moderator: Off topic")).toBeVisible();

    const guest = await browser.newPage();
    await guest.goto(`/reviews/${review.id}`);
    await expect(guest.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(guest.getByText(text)).toHaveCount(0);
    await guest.goto(`/albums/${album.id}/reviews`);
    await expect(guest.getByText(DEMO_BLEACH_REVIEW)).toBeVisible();
    await expect(guest.getByText(text)).toHaveCount(0);

    await page.getByRole("button", { name: `Restore ${author.displayName}'s review` }).click();
    await page
      .getByRole("dialog", { name: `Restore ${author.displayName}'s review?` })
      .getByRole("button", { name: "Restore", exact: true })
      .click();
    await expect(page.getByText("Hidden by a moderator: Off topic")).toHaveCount(0);

    await guest.goto(`/reviews/${review.id}`);
    await expect(guest.getByText(text)).toBeVisible();
    await guest.close();

    await page.goto("/admin/content-log");
    await expect(page.getByRole("main")).toContainText("Off topic");
  });

  test("an admin blocks a signed-in user, who is signed out and refused; unblocking restores access (US-039)", async ({
    page,
    browser,
    request,
  }) => {
    const target = await createAccount(request, "blockme");
    await createPost(request, target, "Post by an account that will be blocked");
    const guest = await browser.newPage();
    await guest.goto(`/u/${target.username}/posts`);
    await expect(guest.getByText("Post by an account that will be blocked")).toBeVisible();
    const userContext = await browser.newContext();
    const userPage = await userContext.newPage();
    await logIn(userPage, target.username, target.password);

    await logIn(page, ADMIN.username, ADMIN.password);
    await page.goto("/admin/users");
    await page.getByRole("searchbox", { name: "Username starts with" }).fill(target.username);
    await page.getByRole("button", { name: "Apply" }).click();
    await page.getByRole("button", { name: `Block @${target.username}` }).click();
    const dialog = page.getByRole("dialog", { name: `Block @${target.username}?` });
    await dialog.getByRole("textbox", { name: "Reason" }).fill("Spam account");
    await dialog.getByRole("button", { name: "Block", exact: true }).click();
    await expect(
      page.getByText(`Blocked @${target.username}. Their sessions were ended.`),
    ).toBeFocused();

    await userPage.goto("/notifications");
    await expect(userPage).toHaveURL(/\/login/);
    await userPage.getByLabel("Username or email").fill(target.username);
    await userPage.getByLabel("Password").fill(target.password);
    await userPage.getByRole("button", { name: "Log in" }).click();
    await expect(userPage.getByRole("alert")).toHaveText("This account is blocked.");

    await expect(async () => {
      await guest.reload();
      await expect(guest.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: 20_000 });
    await expect(guest.getByText("Post by an account that will be blocked")).toHaveCount(0);
    await guest.close();

    await page.getByRole("combobox", { name: "Status" }).selectOption("Blocked");
    await page.getByRole("button", { name: "Apply" }).click();
    await page.getByRole("button", { name: `Unblock @${target.username}` }).click();
    await page
      .getByRole("dialog", { name: `Unblock @${target.username}?` })
      .getByRole("button", { name: "Unblock", exact: true })
      .click();
    await expect(page.getByText(`Unblocked @${target.username}.`)).toBeVisible();

    await userPage.getByRole("button", { name: "Log in" }).click();
    await expect(userPage.getByRole("button", { name: /account menu$/ })).toBeVisible();
    await userContext.close();
  });

  test("a regular user cannot open the admin pages (permission matrix)", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "notadmin");
    await logIn(page, user.username, user.password);

    await page.goto("/admin/users");

    await expect(
      page.getByRole("heading", { level: 1, name: "You don't have permission" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Block @/ })).toHaveCount(0);
  });
});
