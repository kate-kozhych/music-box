import { expect, test } from "@playwright/test";

import { createAccount, createReview, findAlbum } from "./support/api";
import { chooseRating, logIn } from "./support/ui";

test.describe("NFR-024 flow 2: search, album, rating and review", () => {
  test("a user searches, rates, reviews, edits and deletes (US-013…US-022)", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "critic");
    await logIn(page, user.username, user.password);

    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Search" })
      .click();
    await page.getByRole("searchbox", { name: "Album or artist" }).fill("Mezzanine");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByRole("status")).toContainText("for “Mezzanine”");
    await page.getByRole("link", { name: /^Cover of Mezzanine by Massive Attack/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Mezzanine" })).toBeVisible();

    const activity = page.getByRole("region", { name: "Your activity" });
    await chooseRating(activity, "4.0 stars");
    await expect(activity.getByRole("group", { name: "Your rating: 4.0 out of 5" })).toBeVisible();

    await activity.getByRole("link", { name: "Write a review" }).click();
    await page
      .getByRole("textbox", { name: "Review", exact: true })
      .fill("Heavy, slow and very good. First take.");
    await chooseRating(page.getByRole("main"), "4.5 stars");
    await page.getByRole("button", { name: "Publish review" }).click();

    await expect(page).toHaveURL(/\/reviews\/[0-9a-f-]+$/);
    await expect(page.getByText("Heavy, slow and very good. First take.")).toBeVisible();

    await page.getByRole("link", { name: "Edit review" }).click();
    await page
      .getByRole("textbox", { name: "Review", exact: true })
      .fill("Heavy, slow and very good. Second take.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Heavy, slow and very good. Second take.")).toBeVisible();
    const reviewUrl = page.url();

    await page.getByRole("button", { name: "Delete review" }).click();
    await page
      .getByRole("group", { name: "Confirm deletion" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page).not.toHaveURL(reviewUrl);

    await page.goto(reviewUrl);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  });

  test("a second review of the same album is refused and links to the first", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "twice");
    const album = await findAlbum(request, "Blue Lines");
    await createReview(request, user, album.id, "My only review of this album.");
    await logIn(page, user.username, user.password);

    await page.goto(`/albums/${album.id}/write`);

    await expect(page.getByText("You already reviewed this album")).toBeVisible();
    await expect(page.getByRole("link", { name: /Open your review/ })).toBeVisible();
  });

  test("an empty review is not published", async ({ page, request }) => {
    const user = await createAccount(request, "empty");
    const album = await findAlbum(request, "Tago Mago");
    await logIn(page, user.username, user.password);
    await page.goto(`/albums/${album.id}/write`);

    await page.getByRole("button", { name: "Publish review" }).click();

    await expect(page.getByRole("textbox", { name: "Review", exact: true })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page).toHaveURL(/\/write$/);
  });

  test("another user cannot edit or delete someone's review (permission matrix)", async ({
    page,
    request,
  }) => {
    const author = await createAccount(request, "owner");
    const other = await createAccount(request, "other");
    const album = await findAlbum(request, "Fantasma");
    const review = await createReview(request, author, album.id, "Author's own words.");
    await logIn(page, other.username, other.password);

    await page.goto(`/reviews/${review.id}`);
    await expect(page.getByText("Author's own words.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit review" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete review" })).toHaveCount(0);

    await page.goto(`/reviews/${review.id}/edit`);
    await expect(page.getByText("Only the author can edit a review.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  });

  test("a guest sees album data but no rating control", async ({ page, request }) => {
    const album = await findAlbum(request, "Protection");
    await page.goto(`/albums/${album.id}`);

    await expect(page.getByRole("heading", { level: 1, name: "Protection" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Community rating" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "4.0 stars" })).toHaveCount(0);
  });
});
