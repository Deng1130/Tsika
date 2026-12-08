import { expect, test } from "@playwright/test";

test.describe("Public routes, auth guards, theme persistence & responsive layout", () => {
  test("landing page renders Tsika brand and auth links without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: /Fast, private messaging with @username discovery/i,
      })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Get started" })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test("Light/Dark mode toggle updates <html> class and persists across reload", async ({
    page,
  }) => {
    await page.goto("/");

    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: "Toggle color theme" });
    await expect(toggle).toBeVisible();

    const initiallyDark = await html.evaluate((el) =>
      el.classList.contains("dark")
    );

    await toggle.click();

    await expect
      .poll(() => html.evaluate((el) => el.classList.contains("dark")))
      .toBe(!initiallyDark);

    await page.reload();

    await expect
      .poll(() => html.evaluate((el) => el.classList.contains("dark")))
      .toBe(!initiallyDark);
  });

  test("protected routes redirect unauthenticated users to /login", async ({
    page,
  }) => {
    await page.goto("/chat");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/onboarding/username");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login and signup pages render forms and Google OAuth option", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /continue with google/i })
    ).toBeVisible();

    await page.goto("/signup");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/username/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /sign up with google/i })
    ).toBeVisible();
  });
});
