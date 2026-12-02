import { expect, test } from "@playwright/test";

import { createAccount, PASSWORD, uniqueName } from "./support/api";
import { accountMenu, logIn, logOut } from "./support/ui";

test.describe("NFR-024 flow 1: accounts and sessions", () => {
  test("a visitor registers, logs out and logs back in (US-001, US-002, US-003)", async ({
    page,
  }) => {
    const username = uniqueName("reg");
    await page.goto("/register");
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Display name").fill("Registered Person");
    await page.getByLabel("Email").fill(`${username}@e2e.musicbox.example.com`);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(accountMenu(page, "Registered Person")).toBeVisible();
    await logOut(page);
    await expect(accountMenu(page, "Registered Person")).toBeHidden();

    await logIn(page, username, PASSWORD);
    await expect(accountMenu(page, "Registered Person")).toBeVisible();
  });

  test("a reload keeps the session and a guarded page stays open", async ({ page, request }) => {
    const user = await createAccount(request, "reload");
    await logIn(page, user.username, user.password);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.reload();

    await expect(page).toHaveURL(/\/settings$/);
    await expect(accountMenu(page, user.displayName)).toBeVisible();
  });

  test("switching accounts shows the second user's data, not the first's", async ({
    page,
    request,
  }) => {
    const first = await createAccount(request, "first");
    const second = await createAccount(request, "second");
    await logIn(page, first.username, first.password);
    await page.goto("/notifications");
    await logOut(page);

    await logIn(page, second.username, second.password);
    await page.goto(`/u/${second.username}`);

    await expect(page.getByRole("heading", { level: 1, name: second.displayName })).toBeVisible();
    await expect(accountMenu(page, second.displayName)).toBeVisible();
    await expect(accountMenu(page, first.displayName)).toBeHidden();
  });

  test("a guest opening a private page is sent to login and back afterwards", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "next");
    await page.goto("/notifications");
    await expect(page).toHaveURL(/\/login\?next=%2Fnotifications$/);

    await page.getByLabel("Username or email").fill(user.username);
    await page.getByLabel("Password").fill(user.password);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
  });

  test("invalid registration input is explained next to the fields", async ({ page, request }) => {
    const taken = await createAccount(request, "taken");
    await page.goto("/register");
    await page.getByLabel("Username").fill(taken.username);
    await page.getByLabel("Display name").fill("Someone");
    await page.getByLabel("Email").fill(`${uniqueName("mail")}@e2e.musicbox.example.com`);
    await page.getByLabel("Password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();

    const password = page.getByLabel("Password");
    await expect(password).toHaveAttribute("aria-invalid", "true");
    await expect(password).toBeFocused();

    await password.fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByLabel("Username")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/already taken|taken/i)).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
  });

  test("a wrong password is refused without saying which part was wrong", async ({
    page,
    request,
  }) => {
    const user = await createAccount(request, "wrongpw");
    await page.goto("/login");
    await page.getByLabel("Username or email").fill(user.username);
    await page.getByLabel("Password").fill("Wrong-Passw0rd");
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.getByRole("alert")).toHaveText(
      "That username, email or password is not right.",
    );
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  });
});
