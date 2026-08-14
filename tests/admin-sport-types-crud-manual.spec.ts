import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://localhost:3004';
const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASSWORD = 'Admin123!';

async function adminLogin(page: Page): Promise<void> {
  await page.goto(`http://localhost:3004/auth/admin/login`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[name="password"]').fill(ADMIN_PASSWORD);
  // Use type=submit which matches "Login as Admin" button
  await Promise.all([
    page.waitForURL('http://localhost:3004/admin', { timeout: 15000 }),
    page.locator('button[type="submit"]').click(),
  ]);
}

function captureConsoleErrors(page: Page): () => string[] {
  const errors: string[] = [];
  const handler = (msg: { type: () => string; text: () => string }) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  };
  page.on('console', handler);
  return () => {
    page.off('console', handler);
    return errors;
  };
}

test.describe('Admin Sport Types CRUD - Full Cycle', () => {
  const stamp = Date.now().toString(36);
  const testSportTypeName = `Playwright Sport Type ${stamp}`;

  test.beforeEach(async ({ page }) => {
    const getErrors = captureConsoleErrors(page);
    await adminLogin(page);
    await page.goto(`${BASE}/admin/sport-types`);
    await page.waitForSelector('h1:has-text("Manage Sport Types")');
    // Store cleanup fn in test info
    (test.info() as unknown as Record<string, unknown>).errorsFn = getErrors;
  });

  test.afterEach(async ({ page }) => {
    const fn = (test.info() as unknown as Record<string, unknown>).errorsFn as () => string[];
    if (fn) {
      const errors = fn();
      if (errors.length > 0) {
        console.log('Console errors:', errors);
      }
    }
  });

  test('1. Page loads, table renders with sport types', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Manage Sport Types');
    await expect(page.locator('table th')).toContainText(['Name', 'Description', 'Courts', 'Actions']);
    const rows = page.locator('table tbody tr');
    await expect(rows.first()).toBeVisible();
  });

  test('2. Add sport type - dialog opens, fills, submits, appears in table', async ({ page }) => {
    await page.click('button:has-text("Add Sport Type")');
    await page.waitForSelector('[role="dialog"]');
    await expect(page.locator('[role="dialog"]')).toBeVisible();

    await page.fill('input[name="name"]', testSportTypeName);
    await page.fill('input[name="description"]', 'Playwright test sport type');

    await page.click('button[type="submit"]:has-text("Add Sport Type")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    await expect(page.locator(`table tbody >> text=${testSportTypeName}`)).toBeVisible();
  });

  test('3. Add sport type - empty submit fires Zod validation errors', async ({ page }) => {
    await page.click('button:has-text("Add Sport Type")');
    await page.waitForSelector('[role="dialog"]');

    await page.click('button[type="submit"]:has-text("Add Sport Type")');

    // Zod should show field errors
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible(); // dialog stays open
    const fieldErrors = page.locator('[role="dialog"] [data-slot="form-field-error"], [role="dialog"] .field-error, [role="dialog"] [aria-invalid="true"]');
    const errorCount = await fieldErrors.count();
    console.log('Validation error elements found:', errorCount);
    expect(errorCount).toBeGreaterThan(0);
  });

  test('4. Edit sport type - dialog pre-fills, changes name, saves, table updates', async ({ page }) => {
    // Ensure sport type exists
    const sportTypeExists = await page.locator(`table tbody >> text=${testSportTypeName}`).count() > 0;
    if (!sportTypeExists) {
      await page.click('button:has-text("Add Sport Type")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', testSportTypeName);
      await page.click('button[type="submit"]:has-text("Add Sport Type")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    }

    const sportTypeRow = page.locator(`table tbody tr:has-text("${testSportTypeName}")`);
    await expect(sportTypeRow).toBeVisible();

    // Click edit (pencil icon button)
    await sportTypeRow.locator('button').first().click();
    await page.waitForSelector('[role="dialog"]');

    // Verify pre-filled
    const nameInput = page.locator('input[name="name"]');
    await expect(nameInput).toHaveValue(testSportTypeName);

    const newName = `${testSportTypeName} - Edited`;
    await nameInput.clear();
    await nameInput.fill(newName);

    await page.click('button[type="submit"]:has-text("Save Changes")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    await expect(page.locator(`table tbody >> text=${newName}`)).toBeVisible();
  });

  test('5. Delete sport type - confirm, row removed', async ({ page }) => {
    // Create sport type to delete
    const deleteSportTypeName = `Delete Me ${stamp}`;
    await page.click('button:has-text("Add Sport Type")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', deleteSportTypeName);
    await page.click('button[type="submit"]:has-text("Add Sport Type")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    const sportTypeRow = page.locator(`table tbody tr:has-text="${deleteSportTypeName}")`);
    await expect(sportTypeRow).toBeVisible();

    // Click delete (trash icon button - 2nd button in the actions cell)
    await sportTypeRow.locator('button').nth(1).click({ force: true });

    // Wait for row removal
    await expect(page.locator(`table tbody >> text=${deleteSportTypeName}`)).not.toBeVisible();
  });

  test('6. Search - type, debounce 600ms, URL updates with ?search=, table filters', async ({ page }) => {
    // Ensure no dialog is open first
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.fill('Basketball');

    // Wait for debounce (500ms) + navigation
    await page.waitForURL(/search=Basketball/, { timeout: 5000 });

    await expect(page).toHaveURL(/search=Basketball/);
    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    console.log(`Search "Basketball" returned ${count} rows`);
    expect(count).toBeGreaterThan(0);
  });

  test('7. Pagination - next page, URL updates with ?page=', async ({ page }) => {
    const nextButton = page.locator('button[aria-label="Go to next page"]');
    const isDisabled = await nextButton.isDisabled();
    if (isDisabled) {
      console.log('Only 1 page - skipping pagination test');
      return;
    }

    await nextButton.click();
    await page.waitForURL(/page=2/, { timeout: 5000 });
    await expect(page).toHaveURL(/page=2/);
  });

  test('8. Page size - change to 25, URL updates with ?pageSize=', async ({ page }) => {
    const selectTrigger = page.locator('button[aria-label="Rows per page"]');
    await selectTrigger.click();
    await page.waitForSelector('[role="listbox"]', { state: 'visible' });
    await page.locator('[role="option"]:visible').filter({ hasText: '25' }).click();
    await page.waitForURL(/pageSize=25/, { timeout: 5000 });
    await expect(page).toHaveURL(/pageSize=25/);
  });
});
