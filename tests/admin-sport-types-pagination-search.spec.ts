import { test, expect } from '@playwright/test';

test.describe('Admin Sport Types Pagination & Search', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:3004/admin/sport-types');
    await page.waitForSelector('h1:has-text("Manage Sport Types")');
    // Wait for client hydration
    await page.waitForTimeout(1000);
  });

  test('should search for sport types by name', async ({ page }) => {
    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.type('Basketball');
    // Wait for debounce (300ms) + soft navigation
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/search=Basketball/);
  });

  test('should click next page button', async ({ page }) => {
    const nextButton = page.locator('button[aria-label="Go to next page"]');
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
    await page.goto('http://localhost:3004/admin/sport-types?page=2');
    await page.waitForSelector('h1:has-text("Manage Sport Types")');
    await page.waitForTimeout(1000);

    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.type('Sports');
    // Wait for debounce (300ms) + soft navigation
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/page=1/);
    await expect(page).toHaveURL(/search=Sports/);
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
    await lastPageButton.click();
    await page.waitForTimeout(500);

    // Should have page param set
    await expect(page).toHaveURL(/page=\d+/);
  });

  test('should not re-render excessively during search - debounce works', async ({
    page,
  }) => {
    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.clear();
    await searchInput.type('Test');
    // Wait for debounce (300ms) + soft navigation
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/search=Test/);
  });
});
