import { test, expect } from "@playwright/test";

function unique() {
  // Date-based uniqueness; Playwright runs are sequential per file here.
  const n = Date.now().toString().slice(-8);
  return { username: `user${n}`, email: `user${n}@example.com`, password: "password123" };
}

test("guard redirects anonymous user from home to login", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("identity")).toBeVisible();
});

test("signup, see home, logout, log back in", async ({ page }) => {
  const u = unique();

  // signup
  await page.goto("/signup");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("username").fill(u.username);
  await page.getByTestId("email").fill(u.email);
  await page.getByTestId("password").fill(u.password);
  await page.getByTestId("passwordConfirm").fill(u.password);
  await page.getByTestId("submit").click();

  // lands on home, authenticated
  await expect(page.getByTestId("home-heading")).toBeVisible();
  await expect(page.getByTestId("nav-username")).toHaveText(u.username);

  // logout -> back to login
  await page.getByTestId("logout").click();
  await expect(page.getByTestId("identity")).toBeVisible();

  // login again
  await page.waitForLoadState("networkidle");
  await page.getByTestId("identity").fill(u.email);
  await page.getByTestId("password").fill(u.password);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("home-heading")).toBeVisible();
});

test("login shows error on bad credentials", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("identity").fill("nobody@example.com");
  await page.getByTestId("password").fill("wrongpassword");
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("server-error")).toBeVisible();
});
