import { test, expect } from "@playwright/test";

test.describe("Auth Flow", () => {
  const testEmail = `test${Date.now()}@example.com`;
  const testPassword = "password123";

  test("Login form - validation error for invalid email", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");

    // Fill with invalid email (too short for password too)
    await page.locator('input[name="email"]').fill("not-an-email");
    await page.locator('input[name="password"]').fill("password123");

    // Submit
    await page.locator('button[type="submit"]').first().click();

    // Should show form-level error via toast
    await page.waitForTimeout(1500);
    // Error should be shown (either field or form level)
    const hasError = await page.locator('[role="alert"]').count() > 0
      || await page.locator('[data-slot="field-error"]').count() > 0;
    expect(hasError).toBeTruthy();
  });

  test("Login form - error for non-existent user", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");

    await page.locator('input[name="email"]').fill("nonexistent@example.com");
    await page.locator('input[name="password"]').fill("password123");

    await page.locator('button[type="submit"]').first().click();

    // After refactor, login errors show a generic form error
    const hasError = await page.locator('[role="alert"]').count() > 0
      || await page.locator('[data-slot="field-error"]').count() > 0;
    expect(hasError).toBeTruthy();
  });

  test("Signup form - creates account and logs in", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");

    // Switch to Sign Up tab - use text selector
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);

    // Fill signup form
    await page.locator('input[name="name"]').fill("Test User");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);

    // Submit
    await page.locator('button[type="submit"]').first().click();

    // Should redirect to home after signup
    await expect(page).not.toHaveURL(/.*\/auth/, { timeout: 10000 });
  });

  test("Login form - logs in with existing account", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");

    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);

    await page.locator('button[type="submit"]').first().click();

    // Should redirect to home after login
    await expect(page).not.toHaveURL(/.*\/auth/, { timeout: 10000 });
  });

  test("Signup form - error for duplicate email", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");

    // Switch to Sign Up tab
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);

    // Fill with already registered email
    await page.locator('input[name="name"]').fill("Test User");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);

    // Submit
    await page.locator('button[type="submit"]').first().click();

    // Should show email already exists error
    await expect(page.locator("text=Email already exists")).toBeVisible({ timeout: 8000 });
  });

  test("Signup and login - session is created", async ({ page }) => {
    const sessionEmail = `session${Date.now()}@example.com`;
    const sessionPassword = "password123";

    // Signup
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);
    await page.locator('input[name="name"]').fill("Session User");
    await page.locator('input[name="email"]').fill(sessionEmail);
    await page.locator('input[name="password"]').fill(sessionPassword);
    await page.locator('button[type="submit"]').first().click();

    // Wait for navigation away from auth page
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    // Verify session via API
    const sessionResponse = await page.request.get("/api/auth/get-session");
    expect(sessionResponse.ok()).toBeTruthy();
    const session = await sessionResponse.json();
    expect(session).not.toBeNull();
    expect(session.user).toBeDefined();
    expect(session.user.email).toBe(sessionEmail);

    // Logout by removing session cookie from browser
    const cookiesBefore = await page.context().cookies();
    const sessionCookie = cookiesBefore.find((c) => c.name.includes("session_token"));
    expect(sessionCookie).toBeDefined();

    // Remove session cookie
    await page.context().clearCookies({ name: sessionCookie!.name });

    // Verify session is cleared in browser
    const afterLogoutResp = await page.request.get("/api/auth/get-session");
    const afterLogoutSession = await afterLogoutResp.json();
    expect(afterLogoutSession).toBeNull();
  });
});
