import { test, expect } from "@playwright/test";

test.describe("Profile CRUD", () => {
  const testEmail = `profilecrud${Date.now()}@example.com`;
  const testPassword = "password123";

  test.beforeEach(async ({ page }) => {
    // Capture console errors per test
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    (page as any).consoleErrors = consoleErrors;
  });

  test("Signup creates profile row in DB with ACTIVE status and no console errors", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];

    // 1. Signup via UI
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);
    await page.locator('input[name="name"]').fill("CRUD Test User");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();

    // Wait for redirect away from /auth
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    // 2. Verify session and profile data via API
    const sessionResp = await page.request.get("/api/auth/get-session");
    expect(sessionResp.ok()).toBeTruthy();
    const session = await sessionResp.json();
    expect(session.user).toBeDefined();
    expect(session.user.email).toBe(testEmail);

    // 3. Navigate to profile page and verify ACTIVE status is shown
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");

    // isActive should be true because profileStatus === ProfileStatus.ACTIVE
    await expect(page.locator("text=/active/i")).toBeVisible({ timeout: 5000 });

    // 4. Verify no console errors
    expect(consoleErrors).toHaveLength(0);
  });

  test("Profile update form — fields pre-filled, no console errors", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];

    // Login first
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    await page.goto("/profile");
    await page.waitForLoadState("networkidle");

    // Verify form fields are pre-filled with signup data
    await expect(page.locator('input[name="fullName"]')).toHaveValue("CRUD Test User");
    await expect(page.locator('input[name="email"]')).toHaveValue(testEmail);

    expect(consoleErrors).toHaveLength(0);
  });

  test("Profile update — full name changed, persists after reload", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];

    // Login
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    await page.goto("/profile");
    await page.waitForLoadState("networkidle");

    // Update full name
    await page.locator('input[name="fullName"]').clear();
    await page.locator('input[name="fullName"]').fill("Updated CRUD Name");

    // Submit
    await page.locator('button[type="submit"]').first().click();
    await page.waitForTimeout(2000);

    // Reload and verify persisted
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.locator('input[name="fullName"]')).toHaveValue("Updated CRUD Name");

    expect(consoleErrors).toHaveLength(0);
  });

  test("Login still works after profile update", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();

    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });
    expect(page.url()).not.toContain("/auth");
  });

  test("Signup with duplicate email shows error", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);
    await page.locator('input[name="name"]').fill("Duplicate User");
    await page.locator('input[name="email"]').fill(testEmail); // already registered
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();

    await expect(page.locator("text=Email already exists")).toBeVisible({ timeout: 8000 });
  });

  test("Full signup → session → logout → login flow with zero console errors", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];
    const email = `fulllogin${Date.now()}@example.com`;
    const password = "password123";

    // Signup
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);
    await page.locator('input[name="name"]').fill("Full Login User");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    // Verify session
    const sessionResp = await page.request.get("/api/auth/get-session");
    expect(sessionResp.ok()).toBeTruthy();
    const session = await sessionResp.json();
    expect(session.user.email).toBe(email);

    // Logout
    await page.locator('button:has-text("Logout")').first().click();
    await page.waitForTimeout(2000);

    // Session cleared
    const afterLogoutResp = await page.request.get("/api/auth/get-session");
    const afterLogout = await afterLogoutResp.json();
    expect(afterLogout).toBeNull();

    // Login again
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    // Session restored
    const reLoginResp = await page.request.get("/api/auth/get-session");
    const reLogin = await reLoginResp.json();
    expect(reLogin.user.email).toBe(email);

    expect(consoleErrors).toHaveLength(0);
  });
});
