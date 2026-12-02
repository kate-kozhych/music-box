import { expect, test, type Page } from "@playwright/test";

import { ADMIN, createAccount, findAlbum } from "./support/api";
import { chooseRating, logIn, logOut } from "./support/ui";

async function logListen(
  page: Page,
  options: { date: string; note: string; isPrivate?: boolean; rating?: string },
): Promise<void> {
  const opener = page.getByRole("button", { name: "Log a listen" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Log a listen" });
  await dialog.getByRole("textbox", { name: "Listened on" }).fill(options.date);
  if (options.rating) {
    await chooseRating(dialog, options.rating);
  }
  await dialog.getByRole("textbox", { name: "Note" }).fill(options.note);
  if (options.isPrivate) {
    await dialog.getByRole("radio", { name: "Private — only you" }).check();
  }
  await dialog.getByRole("button", { name: "Log listen" }).click();
  await expect(dialog).toBeHidden();
}

async function diaryEntryLinks(page: Page, username: string) {
  await page.goto(`/u/${username}/diary`);
  await expect(page.getByRole("heading", { level: 2, name: "Diary" })).toBeVisible();
  return page.getByRole("main").getByRole("listitem");
}

test.describe("NFR-024 flow 3: diary, re-listens and privacy", () => {
  test("public, re-listen and private entries are visible only to the right people (US-024…US-026)", async ({
    page,
    request,
  }) => {
    const owner = await createAccount(request, "diarist");
    const other = await createAccount(request, "peek");
    const album = await findAlbum(request, "Michigan");
    await logIn(page, owner.username, owner.password);
    await page.goto(`/albums/${album.id}`);

    await logListen(page, { date: "2026-11-02", note: "First public spin", rating: "4.0 stars" });
    await logListen(page, { date: "2026-11-09", note: "Public re-listen" });
    await logListen(page, { date: "2026-11-16", note: "Secret late-night spin", isPrivate: true });

    const entries = await diaryEntryLinks(page, owner.username);
    await expect(page.getByText("Secret late-night spin")).toBeVisible();
    await expect(page.getByText("Public re-listen")).toBeVisible();
    await expect(page.getByText("First public spin")).toBeVisible();
    await expect(entries.filter({ hasText: "Private" })).toHaveCount(1);
    await page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ hasText: "Secret late-night spin" })
      .getByRole("link")
      .last()
      .click();
    await expect(page).toHaveURL(/\/diary\/[0-9a-f-]+$/);
    const privateUrl = page.url();
    await logOut(page);

    for (const viewer of ["guest", "other user", "admin"] as const) {
      if (viewer === "other user") await logIn(page, other.username, other.password);
      if (viewer === "admin") await logIn(page, ADMIN.username, ADMIN.password);
      await diaryEntryLinks(page, owner.username);
      await expect(page.getByText("Public re-listen"), viewer).toBeVisible();
      await expect(page.getByText("Secret late-night spin"), viewer).toHaveCount(0);
      await page.goto(privateUrl);
      await expect(
        page.getByRole("heading", { level: 1, name: "Page not found" }),
        viewer,
      ).toBeVisible();
      await expect(page.getByText("Secret late-night spin"), viewer).toHaveCount(0);
      if (viewer !== "guest") await logOut(page);
    }
  });

  test("a listen in the future is refused with an explanation", async ({ page, request }) => {
    const owner = await createAccount(request, "future");
    const album = await findAlbum(request, "Homework");
    await logIn(page, owner.username, owner.password);
    await page.goto(`/albums/${album.id}`);

    await page.getByRole("button", { name: "Log a listen" }).click();
    const dialog = page.getByRole("dialog", { name: "Log a listen" });
    await dialog.getByRole("textbox", { name: "Listened on" }).fill("2099-01-01");
    await dialog.getByRole("button", { name: "Log listen" }).click();

    await expect(dialog.getByText("That day hasn't happened yet.")).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Listened on" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });
});
