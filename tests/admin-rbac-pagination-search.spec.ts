import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://localhost:4002';

async function adminLogin(page: Page) {
  await page.goto(`${BASE}/auth/admin/login`);
  await page.waitForLoadState('networkidle');
  const email = process.env.ADMIN_EMAIL ?? 'admin@example.com';
  const password = process.env.ADMIN_PASSWORD ?? 'Admin123!';
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: /login as admin/i }).click();
  // Wait for URL to be exactly /admin (not a callbackUrl with /admin in it).
  // The login POST succeeds quickly; we then follow the redirect chain.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  await page.waitForURL(/^http:\/\/localhost:4002\/admin(?:\/|$)/, { timeout: 30_000 });
}

/**
 * Admin RBAC Pagination & Search tests.
 * Verifies all 4 tabs have pagination + search working like /admin/courts.
 * Dev server must be running at http://localhost:4002.
 */

test.describe('Admin RBAC Pagination & Search — Roles Tab', () => {
  test.beforeEach(async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${BASE}/admin/rbac?tab=roles`);
    await expect(page.getByRole('heading', { name: /roles & permissions/i })).toBeVisible();
    await page.waitForTimeout(800);
  });

  test('shows pagination footer', async ({ page }) => {
    await expect(page.getByText(/\d+ to \d+ of \d+ results/)).toBeVisible();
  });

  test('shows first/prev/next/last buttons', async ({ page }) => {
    await expect(page.locator('button[aria-label="Go to first page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to previous page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to next page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to last page"]')).toBeVisible();
  });

  test('next page button updates URL', async ({ page }) => {
    const nextBtn = page.locator('button[aria-label="Go to next page"]');
    if (!(await nextBtn.isDisabled())) {
      await nextBtn.click();
      await page.waitForTimeout(500);
      await expect(page).toHaveURL(/page=2/);
    }
  });

  test('rows per page dropdown works', async ({ page }) => {
    await page.locator('button[aria-label="Rows per page"]').click();
    await page.waitForSelector('[role="listbox"]', { state: 'visible' });
    await page.locator('[role="option"]:visible').filter({ hasText: '25' }).click();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/pageSize=25/);
    await expect(page).toHaveURL(/page=1/);
  });

  test('search resets to page 1', async ({ page }) => {
    await page.goto(`${BASE}/admin/rbac?tab=roles&page=2`);
    await page.waitForTimeout(800);
    await page.locator('input[type="search"]').fill('admin');
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/page=1/);
    await expect(page).toHaveURL(/search=admin/);
  });

  test('search survives pagination', async ({ page }) => {
    await page.locator('input[type="search"]').fill('admin');
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/search=admin/);
    const nextBtn = page.locator('button[aria-label="Go to next page"]');
    if (!(await nextBtn.isDisabled())) {
      await nextBtn.click();
      await page.waitForTimeout(500);
      await expect(page).toHaveURL(/search=admin/);
      await expect(page).toHaveURL(/page=2/);
    }
  });
});

test.describe('Admin RBAC Pagination & Search — Permissions Tab', () => {
  test.beforeEach(async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${BASE}/admin/rbac?tab=permissions`);
    await expect(page.getByRole('heading', { name: /roles & permissions/i })).toBeVisible();
    await page.waitForTimeout(800);
  });

  test('shows pagination footer', async ({ page }) => {
    await expect(page.getByText(/\d+ to \d+ of \d+ results/)).toBeVisible();
  });

  test('shows pagination buttons', async ({ page }) => {
    await expect(page.locator('button[aria-label="Go to first page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to next page"]')).toBeVisible();
  });

  test('search works and resets to page 1', async ({ page }) => {
    await page.locator('input[type="search"]').fill('user');
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/search=user/);
    await expect(page).toHaveURL(/page=1/);
  });

  test('rows per page dropdown works', async ({ page }) => {
    await page.locator('button[aria-label="Rows per page"]').click();
    await page.waitForSelector('[role="listbox"]', { state: 'visible' });
    await page.locator('[role="option"]:visible').filter({ hasText: '50' }).click();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/pageSize=50/);
  });
});

test.describe('Admin RBAC Pagination & Search — Groups Tab', () => {
  test.beforeEach(async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${BASE}/admin/rbac?tab=groups`);
    await expect(page.getByRole('heading', { name: /roles & permissions/i })).toBeVisible();
    await page.waitForTimeout(800);
  });

  test('shows pagination footer', async ({ page }) => {
    await expect(page.getByText(/\d+ to \d+ of \d+ results/)).toBeVisible();
  });

  test('shows pagination buttons', async ({ page }) => {
    await expect(page.locator('button[aria-label="Go to first page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to last page"]')).toBeVisible();
  });

  test('search works and resets to page 1', async ({ page }) => {
    await page.locator('input[type="search"]').fill('admin');
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/search=admin/);
    await expect(page).toHaveURL(/page=1/);
  });
});

test.describe('Admin RBAC Pagination & Search — Users Tab', () => {
  test.beforeEach(async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${BASE}/admin/rbac?tab=users`);
    await expect(page.getByRole('heading', { name: /roles & permissions/i })).toBeVisible();
    await page.waitForTimeout(800);
  });

  test('shows pagination footer', async ({ page }) => {
    await expect(page.getByText(/\d+ to \d+ of \d+ results/)).toBeVisible();
  });

  test('shows first/prev/next/last buttons', async ({ page }) => {
    await expect(page.locator('button[aria-label="Go to first page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to previous page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to next page"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Go to last page"]')).toBeVisible();
  });

  test('next page button updates URL', async ({ page }) => {
    const nextBtn = page.locator('button[aria-label="Go to next page"]');
    if (!(await nextBtn.isDisabled())) {
      await nextBtn.click();
      await page.waitForTimeout(500);
      await expect(page).toHaveURL(/page=2/);
    }
  });

  test('rows per page dropdown works', async ({ page }) => {
    await page.locator('button[aria-label="Rows per page"]').click();
    await page.waitForSelector('[role="listbox"]', { state: 'visible' });
    await page.locator('[role="option"]:visible').filter({ hasText: '10' }).click();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/pageSize=10/);
    await expect(page).toHaveURL(/page=1/);
  });

  test('search works and resets to page 1', async ({ page }) => {
    await page.locator('input[type="search"]').fill('admin');
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/search=admin/);
    await expect(page).toHaveURL(/page=1/);
  });

  test('search survives pagination', async ({ page }) => {
    await page.locator('input[type="search"]').fill('admin');
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/search=admin/);
    const nextBtn = page.locator('button[aria-label="Go to next page"]');
    if (!(await nextBtn.isDisabled())) {
      await nextBtn.click();
      await page.waitForTimeout(500);
      await expect(page).toHaveURL(/search=admin/);
      await expect(page).toHaveURL(/page=2/);
    }
  });
});
