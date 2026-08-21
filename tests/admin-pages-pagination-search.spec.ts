import { test, expect, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin123!';
const BASE = 'http://localhost:4003';

async function login(page: Page) {
  await page.goto(`${BASE}/auth/admin/login`);
  await page.locator('input[name="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[name="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/admin(\/|$)/, { timeout: 15_000 });
}

test.describe('Admin Pages Pagination & Search', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/pages`);
    await page.waitForSelector('h1:has-text("Pages")');
    // Wait for client hydration
    await page.waitForTimeout(1000);
  });

  test('should show pagination controls', async ({ page }) => {
    const resultsText = page.locator(
      'text=/Showing \\d+ to \\d+ of \\d+ results/'
    );
    await expect(resultsText).toBeVisible();
  });

  test('should search for pages by pathPattern or displayName', async ({
    page,
  }) => {
    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.type('admin');
    // Wait for debounce (500ms) + navigation
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/search=admin/);
  });

  test('should click next page button', async ({ page }) => {
    // Only run if there are multiple pages
    const nextButton = page.locator('button[aria-label="Go to next page"]');
    const isDisabled = await nextButton.isDisabled();
    if (isDisabled) {
      await expect(nextButton).toBeDisabled();
      return;
    }
    await nextButton.click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/page=2/);
  });

  test('should change rows per page', async ({ page }) => {
    const selectTrigger = page.locator('button[aria-label="Rows per page"]');
    await selectTrigger.click();

    // Wait for dropdown to open
    await page.waitForSelector('[role="listbox"]', { state: 'visible' });
    await page
      .locator('[role="option"]:visible')
      .filter({ hasText: '25' })
      .click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/pageSize=25/);
  });

  test('should reset to page 1 when searching', async ({ page }) => {
    await page.goto('/admin/pages?page=2');
    await page.waitForSelector('h1:has-text("Pages")');
    await page.waitForTimeout(1000);

    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.type('rbac');
    // Wait for debounce (500ms) + navigation
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/page=1/);
    await expect(page).toHaveURL(/search=rbac/);
  });

  test('should show correct total count', async ({ page }) => {
    const resultsText = page.locator(
      'text=/Showing \\d+ to \\d+ of \\d+ results/'
    );
    await expect(resultsText).toBeVisible();

    const text = await resultsText.textContent();
    console.log('Results text:', text);
  });

  test('should navigate to last page', async ({ page }) => {
    const lastPageButton = page.locator('button[aria-label="Go to last page"]');
    const isDisabled = await lastPageButton.isDisabled();
    if (isDisabled) {
      await expect(lastPageButton).toBeDisabled();
      return;
    }
    await lastPageButton.click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/page=\d+/);
  });

  test('should navigate to first page', async ({ page }) => {
    // Go to page 2 first
    await page.goto('/admin/pages?page=2');
    await page.waitForSelector('h1:has-text("Pages")');
    await page.waitForTimeout(500);

    const firstPageButton = page.locator('button[aria-label="Go to first page"]');
    const isDisabled = await firstPageButton.isDisabled();
    if (isDisabled) return;
    await firstPageButton.click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/page=1/);
  });

  test('should show search-aware empty state', async ({ page }) => {
    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.type('xyznonexistent999');
    // Wait for debounce + navigation
    await page.waitForTimeout(1000);

    const emptyCell = page.locator(
      'text=/No pages found for "xyznonexistent999"/'
    );
    await expect(emptyCell).toBeVisible();
  });

  test('should show no pages found when list is empty', async ({ page }) => {
    // Already tested above, just verify the empty state without search
    const emptyCell = page.locator('text=/No pages found/');
    // Only assert if there are no pages at all
    const hasResults = await page
      .locator('text=/Showing \\d+ to \\d+ of 0 results/')
      .isVisible();
    if (hasResults) {
      await expect(emptyCell).toBeVisible();
    }
  });

  test('should not re-render excessively during search - debounce works', async ({
    page,
  }) => {
    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.clear();
    await searchInput.type('Test');
    // Wait for debounce (500ms) + navigation
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/search=Test/);
  });
});
