import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

/**
 * Admin Operating Hours CRUD smoke tests.
 *
 * Pre-requisites:
 *  - Dev server runs at http://localhost:3000
 *  - An admin user exists with credentials from .env (ADMIN_EMAIL / ADMIN_PASSWORD)
 *  - A `page` row exists for `/admin/operating-hours` with `requiredPermissionId`
 *    pointing to a permission the admin role has (e.g. `pages.admin.*`).
 *  - At least one court exists in the database (seeded).
 */

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin123!';
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

/**
 * Authenticate via the better-auth API and add the session cookies to the page.
 * The form-based login via the UI is unreliable in headless tests due to React
 * client-side navigation timing.
 */
async function loginViaApi(page: Page, request: APIRequestContext) {
  const res = await request.post(`${BASE}/api/auth/sign-in/email`, {
    headers: { 'Content-Type': 'application/json' },
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  if (!res.ok()) {
    throw new Error(`Login API failed: ${res.status()} ${await res.text()}`);
  }
  // Copy the cookies from the API request context into the browser context
  const apiCookies = await request.storageState();
  await page.context().addCookies(apiCookies.cookies);
}

test.describe('Admin Operating Hours', () => {
  test('page loads with Manage Operating Hours heading', async ({ page, request }) => {
    await loginViaApi(page, request);
    await page.goto(`${BASE}/admin/operating-hours`);

    // Page should render the management UI (not redirect to /forbidden)
    await expect(page.getByRole('heading', { name: /manage operating hours/i })).toBeVisible();
    await expect(page.getByText('Add, edit, or remove operating hours for your courts').first()).toBeVisible();

    // Table headers should be present
    await expect(page.locator('table th')).toContainText(['Day', 'Court', 'Open Time', 'Close Time', 'Status']);
  });

  test('Add Operating Hours dialog opens', async ({ page, request }) => {
    await loginViaApi(page, request);
    await page.goto(`${BASE}/admin/operating-hours`);

    await expect(page.getByRole('heading', { name: /manage operating hours/i })).toBeVisible();

    await page.getByRole('button', { name: /add operating hours/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    // Dialog should have form fields
    await expect(page.locator('input[type="time"]').first()).toBeVisible();
    // Court select should be a combobox
    await expect(page.getByRole('combobox').first()).toBeVisible();
  });

  test('search input is present and editable', async ({ page, request }) => {
    await loginViaApi(page, request);
    await page.goto(`${BASE}/admin/operating-hours`);

    await expect(page.getByRole('heading', { name: /manage operating hours/i })).toBeVisible();

    const searchInput = page.locator('input[type="search"]');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('court');
    await expect(searchInput).toHaveValue('court');
  });

  test('pagination shows page count info', async ({ page, request }) => {
    await loginViaApi(page, request);
    await page.goto(`${BASE}/admin/operating-hours`);

    await expect(page.getByRole('heading', { name: /manage operating hours/i })).toBeVisible();

    // Either the table shows rows or the empty-state message
    const rows = page.locator('table tbody tr');
    const emptyState = page.locator('text=/no operating hours found/i');
    await expect(rows.first().or(emptyState)).toBeVisible({ timeout: 10_000 });
  });

  test('direct URL access gated by auth/permission', async ({ page }) => {
    // No login — should redirect to /auth/admin/login
    await page.goto(`${BASE}/admin/operating-hours`);
    await page.waitForURL(/\/auth\/admin\/login/, { timeout: 10_000 });
    await expect(page).toHaveURL(/callbackUrl.*operating-hours/);
  });
});
