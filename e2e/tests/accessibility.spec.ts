import { expect, test } from "@playwright/test";

import { createAccount, DEMO_PASSWORD, findAlbum } from "./support/api";
import { expectNoHorizontalOverflow, expectNoSeriousAxeViolations, logIn } from "./support/ui";

test.describe("NFR-051: axe on the ten key pages", () => {
  test("guest pages have no critical or serious axe violations", async ({ page, request }) => {
    const album = await findAlbum(request, "Baduizm");
    for (const [label, path, ready] of [
      ["login", "/login", "Log in"],
      ["register", "/register", "Create an account"],
      ["explore", "/explore", "Explore"],
      ["search", "/search?q=Baduizm", "Search"],
      ["album", `/albums/${album.id}`, "Baduizm"],
      ["profile", "/u/demo_mira", "Mira (demo)"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: ready })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectNoSeriousAxeViolations(page, label);
    }
  });

  test("signed-in pages have no critical or serious axe violations", async ({ page, request }) => {
    const album = await findAlbum(request, "Protection");
    await logIn(page, "demo_mira", DEMO_PASSWORD);
    for (const [label, path, ready] of [
      ["feed", "/feed", "Home feed"],
      ["review editor", `/albums/${album.id}/write`, "Protection"],
      ["diary", "/u/demo_mira/diary", "Mira (demo)"],
      ["notifications", "/notifications", "Notifications"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: ready })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectNoSeriousAxeViolations(page, label);
    }
  });
});

test.describe("US-042: keyboard operation", () => {
  test("the skip link is the first stop and moves focus to the main content", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.locator("main")).toBeFocused();
  });

  test("the log-a-listen dialog keeps focus inside and returns it on Escape", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "keys");
    const album = await findAlbum(request, "Fantasma");
    await logIn(page, user.username, user.password);
    await page.goto(`/albums/${album.id}`);
    const opener = page.getByRole("button", { name: "Log a listen" });
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Log a listen" });
    await expect(dialog).toBeVisible();

    for (let step = 0; step < 14; step += 1) {
      await page.keyboard.press(step < 10 ? "Tab" : "Shift+Tab");
      expect(
        await dialog.evaluate((node) => node.contains(document.activeElement)),
        `focus inside the dialog after key ${step + 1}`,
      ).toBe(true);
    }
    await page.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("a rating can be set with the arrow keys", async ({ page, request }) => {
    const user = await createAccount(request, "arrows");
    const album = await findAlbum(request, "Discovery");
    await logIn(page, user.username, user.password);
    await page.goto(`/albums/${album.id}`);
    const activity = page.getByRole("region", { name: "Your activity" });

    await activity.getByRole("radio", { name: "3.0 stars" }).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");

    await expect(activity.getByRole("radio", { name: "3.5 stars" })).toBeChecked();
    await expect(activity.getByRole("group", { name: "Your rating: 3.5 out of 5" })).toBeVisible();
  });
});

test.describe("NFR-024 flow 8: mobile viewport", () => {
  test("@mobile a guest uses the bottom navigation without horizontal scrolling", async ({
    page,
  }) => {
    await page.goto("/");
    const quick = page.getByRole("navigation", { name: "Quick" });
    await expect(quick).toBeVisible();
    for (const [link, heading] of [
      ["Explore", "Explore"],
      ["Search", "Search"],
      ["Log in", "Log in"],
    ] as const) {
      await quick.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expectNoHorizontalOverflow(page, link);
    }
  });

  test("@mobile a signed-in user reaches the main pages from the bottom bar", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "mobile");
    await logIn(page, user.username, user.password);
    const quick = page.getByRole("navigation", { name: "Quick" });
    for (const [link, heading] of [
      ["Feed", "Home feed"],
      ["Search", "Search"],
      ["Notifications", "Notifications"],
      ["Profile", user.displayName],
    ] as const) {
      await quick.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expectNoHorizontalOverflow(page, link);
      await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    }
    await quick.getByRole("link", { name: "Log" }).click();
    await expect(page).toHaveURL(new RegExp(`/u/${user.username}/diary$`));
  });

  test("@mobile the album page and its dialog fit a phone screen", async ({ page, request }) => {
    const user = await createAccount(request, "phone");
    const album = await findAlbum(request, "Mezzanine");
    await logIn(page, user.username, user.password);
    await page.goto(`/albums/${album.id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Mezzanine" })).toBeVisible();
    await expectNoHorizontalOverflow(page, "album");

    await page.getByRole("button", { name: "Log a listen" }).click();
    const dialog = page.getByRole("dialog", { name: "Log a listen" });
    await expect(dialog.getByRole("button", { name: "Log listen" })).toBeInViewport();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });
});
