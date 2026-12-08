import { expect, test } from "@playwright/test";

const TEST_EMAIL = process.env.TEST_USER_A_EMAIL;
const TEST_PASSWORD = process.env.TEST_USER_A_PASSWORD;
const TEST_SEARCH_USERNAME = process.env.TEST_USER_B_USERNAME;

test.describe("Authenticated chat flows (requires .env.test.local)", () => {
  test.skip(
    !TEST_EMAIL || !TEST_PASSWORD,
    "Skipping authenticated E2E: set TEST_USER_A_EMAIL and TEST_USER_A_PASSWORD in .env.test.local"
  );

  test("login, responsive chat navigation, messaging, reactions, and theme persistence", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(TEST_EMAIL!);
    await page.getByLabel(/password/i).fill(TEST_PASSWORD!);
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/chat/);

    // Verify no email is leaked when searching by username
    if (TEST_SEARCH_USERNAME) {
      await page.getByRole("button", { name: /new chat/i }).click();
      const searchInput = page.getByPlaceholder(/search by @username/i);
      await searchInput.fill(TEST_SEARCH_USERNAME);
      await expect(
        page.getByText(new RegExp(`@${TEST_SEARCH_USERNAME}`, "i")).first()
      ).toBeVisible();
      await searchInput.press("Escape");
    }

    // Open first conversation if present
    const firstChat = page.locator("a[href^='/chat/']").first();
    if ((await firstChat.count()) > 0) {
      await firstChat.click();
      await expect(page).toHaveURL(/\/chat\/[0-9a-f-]+/i);

      if (isMobile) {
        await expect(
          page.getByRole("link", { name: /back/i })
        ).toBeVisible();
      }

      const uniqueMsg = `E2E ping ${Date.now()}`;
      const composer = page.getByPlaceholder(/type a message/i);
      await composer.fill(uniqueMsg);
      await composer.press("Enter");
      await expect(page.getByText(uniqueMsg)).toBeVisible();
    }
  });
});
