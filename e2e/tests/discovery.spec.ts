import { expect, test } from "@playwright/test";

import { createAccount, findAlbum } from "./support/api";
import {
  expectNoHorizontalOverflow,
  expectNoSeriousAxeViolations,
} from "./support/ui";

const PHONE = { width: 360, height: 740 };

test.describe("US-012: user search", () => {
  test("a guest finds a person on the People tab and opens their profile", async ({
    page,
    request,
  }) => {
    const person = await createAccount(request, "findme");
    await page.goto("/search");
    await expect(
      page.getByRole("heading", { level: 1, name: "Search" }),
    ).toBeVisible();

    await page
      .getByRole("navigation", { name: "Search in" })
      .getByRole("link", { name: "People" })
      .click();
    await page.getByLabel("Name or username").fill(person.username);

    const result = page.getByRole("link", {
      name: person.displayName,
      exact: true,
    });
    await expect(result).toBeVisible();
    await expect(page).toHaveURL(/type=users/);
    await expect(page).toHaveURL(new RegExp(`q=${person.username}`));
    await expect(page.getByText(`@${person.username}`)).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expectNoSeriousAxeViolations(page, "people search");

    await result.click();
    await expect(
      page.getByRole("heading", { level: 1, name: person.displayName }),
    ).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/u/${person.username}$`));

    await page.goBack();
    await expect(result).toBeVisible();
  });

  test("the People tab fits a 360 px screen", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/search?type=users&q=demo");
    await expect(
      page.getByRole("list", { name: "People matching demo" }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page, "people search at 360 px");
  });
});

test.describe("US-015: artist page", () => {
  test("a guest goes from an album to its artist and back to an album", async ({
    page,
    request,
  }) => {
    const album = await findAlbum(request, "Baduizm");
    await page.goto(`/albums/${album.id}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Baduizm" }),
    ).toBeVisible();

    const artistLink = page.getByRole("link", { name: "Erykah Badu" }).first();
    await artistLink.click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Erykah Badu" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/artists\/[0-9a-f-]+$/);
    const grid = page.getByRole("list", {
      name: "Albums and EPs by Erykah Badu",
    });
    const baduizm = grid
      .getByRole("link")
      .filter({
        has: page.getByRole("heading", { name: "Baduizm", exact: true }),
      });
    await expect(baduizm).toBeVisible();
    await expect(
      page.getByRole("link", { name: "View on MusicBrainz" }),
    ).toHaveAttribute("href", /^https:\/\/musicbrainz\.org\/artist\//);
    await expect(
      page.getByRole("complementary", { name: "Data sources" }),
    ).toContainText("this artist");
    await page.waitForLoadState("networkidle");
    await expectNoSeriousAxeViolations(page, "artist page");

    await baduizm.click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Baduizm" }),
    ).toBeVisible();
    await expect(page).toHaveURL(`/albums/${album.id}`);
  });

  test("the artist page fits a 360 px screen", async ({ page, request }) => {
    const album = await findAlbum(request, "Baduizm");
    await page.setViewportSize(PHONE);
    await page.goto(`/albums/${album.id}`);
    await expectNoHorizontalOverflow(page, "album at 360 px");
    await page.getByRole("link", { name: "Erykah Badu" }).first().click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Erykah Badu" }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page, "artist page at 360 px");
  });

  test("an unknown artist shows the not-found page", async ({ page }) => {
    await page.goto("/artists/00000000-0000-7000-8000-000000000000");
    await expect(
      page.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeVisible();
  });
});

test.describe("Discover: popular and top rated", () => {
  test("a guest switches the ranking and browser navigation restores it", async ({
    page,
  }) => {
    await page.goto("/");
    const ranking = page.getByRole("navigation", { name: "Rank albums by" });
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: /Popular on musicbox|From the catalog/,
      }),
    ).toBeVisible();

    await ranking.getByRole("link", { name: "Top rated" }).click();
    await expect(page).toHaveURL(/\?sort=top_rated$/);
    await expect(
      page.getByRole("heading", { level: 2, name: "Top rated on musicbox" }),
    ).toBeVisible();
    const topGrid = page.getByRole("list", { name: "Top rated albums" });
    await expect(topGrid.getByRole("listitem").first()).toBeVisible();
    await expect(topGrid.getByText("No ratings yet")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    await expectNoSeriousAxeViolations(page, "discover top rated");

    await page.goBack();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: /Popular on musicbox|From the catalog/,
      }),
    ).toBeVisible();
    await expect(
      ranking.getByRole("link", { name: "Popular" }),
    ).toHaveAttribute("aria-current", "page");

    await page.goForward();
    await expect(
      page.getByRole("heading", { level: 2, name: "Top rated on musicbox" }),
    ).toBeVisible();
    await expect(
      ranking.getByRole("link", { name: "Top rated" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("the top-rated list fits a 360 px screen", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/?sort=top_rated");
    await expect(
      page.getByRole("heading", { level: 2, name: "Top rated on musicbox" }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page, "discover top rated at 360 px");
  });
});
