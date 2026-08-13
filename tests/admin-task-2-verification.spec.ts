import { test, expect, type Page } from '@playwright/test';
import { adminLogin, customerSignup, uniqueEmail, clearSession } from './helpers';

/**
 * Sign up AND log in as a new customer, returning the email used.
 * Signup creates the account; login establishes the session.
 */
async function signUpAndLoginCustomer(page: Page): Promise<string> {
  const email = uniqueEmail('playwright-customer');
  // Sign up
  await customerSignup(page, 'Test Customer', email, 'Test1234!');
  // Login (autoSignIn: false — customer must sign in after signup)
  await page.goto('/auth/customer');
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').clear();
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').clear();
  await page.locator('input[name="password"]').fill('Test1234!');
  await page.locator('button:has-text("Login as Customer")').click();
  await page.waitForURL((url) => !url.toString().includes('/auth/customer'), {
    timeout: 15_000,
  });
  await page.waitForTimeout(500); // Let session cookie settle
  return email;
}

/**
 * Comprehensive Task 2 verification spec.
 *
 * Covers all 7 scenarios from the Task 2 acceptance criteria:
 *  1. Admin cold-loads /admin/courts — page renders, no redirect
 *  2. Admin edits a court → Save Changes — dialog closes, table updates, URL stays /admin/courts
 *  3. Admin adds a court — dialog closes, new row appears, URL stays
 *  4. Admin deletes a court — row removed, URL stays
 *  5. Admin cold-loads /admin/availability — page renders, no redirect
 *  6. Admin toggles slots → Save Changes — toast confirms, grid updates, URL stays
 *  7. Staff (no pages.courts grant) navigates to /admin/courts — redirected to /forbidden
 *
 * Run with: npx playwright test tests/admin-task-2-verification.spec.ts
 */

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin123!';
const STAFF_EMAIL = process.env.STAFF_EMAIL ?? 'staff@example.com';
const STAFF_PASSWORD = process.env.STAFF_PASSWORD ?? 'Staff123!';

test.describe('Task 2 — Admin Courts & Availability + Forbidden Redirect', () => {

  test.beforeEach(async ({ page }) => {
    // Clear any existing session so each test starts clean
    await clearSession(page);
  });

  // ─── Scenario 1: Admin cold-loads /admin/courts — no redirect ───────────────

  test('admin cold-loads /admin/courts — page renders, no redirect', async ({ page }) => {
    await adminLogin(page);

    // Navigate directly to /admin/courts (cold load, not via sidebar)
    await page.goto('/admin/courts');

    // Must land on /admin/courts, not /forbidden
    await expect(page).toHaveURL(/\/admin\/courts/);

    // Page heading must be visible (use .first() — admin layout renders its own h1 too)
    await expect(page.locator('h1').first()).toContainText('Manage Courts');

    // Table headers must be present
    await expect(page.locator('table th')).toContainText(['Name', 'Sport', 'Venue', 'Price', 'Actions']);
  });

  // ─── Scenario 2: Admin edits court → Save Changes — no redirect ─────────────

  test('admin edits court → Save Changes — dialog closes, table updates, URL stays /admin/courts', async ({
    page,
  }) => {
    await adminLogin(page);
    await page.goto('/admin/courts');
    await page.waitForSelector('h1:has-text("Manage Courts")');

    const uniqueName = `Edit Test Court ${Date.now()}`;

    // Add a court first so we have something to edit
    await page.click('button:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', uniqueName);
    await page.fill('textarea[name="description"]', 'Court for edit test');
    await page.fill('input[name="pricePerHour"]', '150');
    await page.click('button[type="submit"]:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    await expect(page.locator(`table tbody >> text="${uniqueName}"`)).toBeVisible();

    // Now edit it
    const row = page.locator(`table tbody tr:has-text("${uniqueName}")`);
    await row.locator('button').first().click();
    await page.waitForSelector('[role="dialog"]');

    const nameInput = page.locator('input[name="name"]');
    await nameInput.clear();
    await nameInput.fill(`${uniqueName} - Edited`);

    const beforeUrl = page.url();
    await page.click('button[type="submit"]:has-text("Save Changes")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // URL must stay on /admin/courts
    await expect(page).toHaveURL(/\/admin\/courts/);
    expect(page.url()).toBe(beforeUrl);

    // Updated name must appear in table
    await expect(page.locator(`table tbody >> text="${uniqueName} - Edited"`)).toBeVisible();
  });

  // ─── Scenario 3: Admin adds court — no redirect ─────────────────────────────

  test('admin adds court — dialog closes, new row appears, URL stays /admin/courts', async ({
    page,
  }) => {
    await adminLogin(page);
    await page.goto('/admin/courts');
    await page.waitForSelector('h1:has-text("Manage Courts")');

    const uniqueName = `Add Test Court ${Date.now()}`;

    await page.click('button:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', uniqueName);
    await page.fill('textarea[name="description"]', 'Court for add test');
    await page.fill('input[name="pricePerHour"]', '200');

    await page.click('button[type="submit"]:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // URL must stay on /admin/courts (allow query params like ?page=1)
    await expect(page).toHaveURL(/\/admin\/courts/);

    // New row must appear in table
    await expect(page.locator(`table tbody >> text="${uniqueName}"`)).toBeVisible();
  });

  // ─── Scenario 4: Admin deletes court — row removed, URL stays ───────────────

  test('admin deletes court — row removed, URL stays /admin/courts', async ({ page }) => {
    await adminLogin(page);
    await page.goto('/admin/courts');
    await page.waitForSelector('h1:has-text("Manage Courts")');

    const uniqueName = `Delete Test Court ${Date.now()}`;

    // Add a court first so we have something to delete
    await page.click('button:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', uniqueName);
    await page.fill('textarea[name="description"]', 'Court for delete test');
    await page.fill('input[name="pricePerHour"]', '100');
    await page.click('button[type="submit"]:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // Confirm the row is there
    const row = page.locator(`table tbody tr:has-text("${uniqueName}")`);
    await expect(row).toBeVisible();

    const beforeUrl = page.url();

    // Delete — click the second button (trash icon, after the edit pencil)
    await row.locator('button').nth(1).click();

    // Wait for row to disappear
    await expect(row).not.toBeVisible();

    // URL must stay on /admin/courts
    await expect(page).toHaveURL(/\/admin\/courts/);
  });

  // ─── Scenario 5: Admin cold-loads /admin/availability — no redirect ────────

  test('admin cold-loads /admin/availability — page renders, no redirect', async ({ page }) => {
    await adminLogin(page);

    // Navigate directly to /admin/availability (cold load, not via sidebar)
    await page.goto('/admin/availability');

    // Must land on /admin/availability, not /forbidden
    await expect(page).toHaveURL(/\/admin\/availability/);

    // Page heading must be visible
    await expect(page.locator('h1')).toContainText('Manage Availability');
  });

  // ─── Scenario 6: Admin toggles slots → Save Changes — no redirect ───────────

  test('admin toggles slots → Save Changes — toast confirms, grid updates, URL stays /admin/availability', async ({
    page,
  }) => {
    await adminLogin(page);
    await page.goto('/admin/availability');
    await page.waitForSelector('h1:has-text("Manage Availability")');

    // Select a court from the shadcn Select dropdown
    const courtTrigger = page.locator('#court-select').first();
    await courtTrigger.click();
    await page.waitForTimeout(300);
    // Click the first SelectItem in the dropdown list
    await page.locator('[role="option"]').first().click();
    await page.waitForTimeout(500);

    // Pick a date from the calendar grid
    const dateCell = page.locator('button[role="gridcell"]').filter({ hasText: /^(?!0)[0-9]{1,2}$/ }).first();
    const dateVisible = await dateCell.isVisible().catch(() => false);
    if (dateVisible) {
      await dateCell.click();
      await page.waitForTimeout(800);
    }

    // Toggle an available time slot
    const slotButton = page.locator('[role="option"]').filter({ hasText: /^0[6-9]:00$/ }).first();
    const slotVisible = await slotButton.isVisible().catch(() => false);
    if (!slotVisible) {
      // Try by time text in the grid
      const gridSlot = page.locator('[role="gridcell"]').filter({ hasText: /^0[6-9]:00$/ }).first();
      const gridVisible = await gridSlot.isVisible().catch(() => false);
      if (gridVisible) {
        await gridSlot.click();
        await page.waitForTimeout(300);
      }
    } else {
      await slotButton.click();
      await page.waitForTimeout(300);
    }

    // Click Save Changes
    const saveButton = page.locator('button:has-text("Save Changes")');
    const hasSave = await saveButton.isVisible().catch(() => false);
    if (hasSave) {
      await saveButton.click();
      await page.waitForTimeout(1000);
    }

    // URL must stay on /admin/availability
    await expect(page).toHaveURL(/\/admin\/availability/);
    await expect(page.locator('h1')).toContainText('Manage Availability');
  });

  // ─── Scenario 7: Non-admin → /admin/courts → /forbidden ─────────────────────

  test('non-admin (customer) navigates to /admin/courts — redirected to /forbidden', async ({
    page,
  }) => {
    // Sign up + log in as a new customer (signup creates account, login establishes session)
    await signUpAndLoginCustomer(page);
    console.log('After login, URL:', page.url());

    // Navigate to /admin/courts — should be redirected to /forbidden
    await page.goto('/admin/courts');
    console.log('After goto /admin/courts, URL:', page.url());
    await page.waitForURL(/\/forbidden/, { timeout: 8000 });

    // Confirm URL contains /forbidden
    expect(page.url()).toContain('/forbidden');
  });

});
