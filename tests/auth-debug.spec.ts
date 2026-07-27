import { test, expect } from "@playwright/test";

const testEmail = `test${Date.now()}@example.com`;

test("Debug: Full signup flow with waits", async ({ page }) => {
  await page.goto("/auth");
  await page.waitForLoadState("networkidle");

  // Switch to Sign Up
  await page.locator("button:has-text('Sign Up')").click();
  await page.waitForTimeout(500);

  // Fill form
  await page.locator('input[name="name"]').fill("Test User");
  await page.locator('input[name="email"]').fill(testEmail);
  await page.locator('input[name="password"]').fill("password123");

  // Submit
  await page.locator('button[type="submit"]').first().click();

  // Wait for URL change - wait specifically for /auth to NO LONGER be the URL
  const initialUrl = page.url();
  console.log("Initial URL:", initialUrl);

  try {
    // Wait for URL to change to something other than /auth
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 10000 });
    console.log("SUCCESS - Redirected to:", page.url());
  } catch {
    console.log("FAILED - Still at:", page.url());
    console.log("URL after wait:", page.url());

    // Check if there's a toast error
    const toast = await page.locator('[data-sonner-toaster], .sonner-toast').first().textContent().catch(() => "no toast");
    console.log("Toast:", toast);

    // Check for any field errors
    const fieldErrors = await page.locator('[data-slot="field-error"]').allTextContents();
    console.log("Field errors:", fieldErrors);
  }
});

test("Debug: Full login flow with waits", async ({ page }) => {
  // First signup to create the account
  await page.goto("/auth");
  await page.waitForLoadState("networkidle");
  await page.locator("button:has-text('Sign Up')").click();
  await page.waitForTimeout(500);
  const email = `logintest${Date.now()}@test.com`;
  await page.locator('input[name="name"]').fill("Login Test");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill("password123");
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/.*\/[^a]/, { timeout: 10000 }).catch(() => console.log("Signup failed:", page.url()));

  // Now go to auth and login
  await page.goto("/auth");
  await page.waitForLoadState("networkidle");

  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill("password123");
  await page.locator('button[type="submit"]').first().click();

  try {
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 10000 });
    console.log("SUCCESS - Redirected to:", page.url());
  } catch {
    console.log("FAILED - Still at:", page.url());
  }
});
