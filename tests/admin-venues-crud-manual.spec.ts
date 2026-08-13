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

test.describe('Admin Venues CRUD - Full Cycle', () => {
  const stamp = Date.now().toString(36);
  const testVenueName = `Playwright Venue ${stamp}`;
  const testAddress = '123 Playwright St, Quezon City';
  const testLocation = 'Metro Manila';

  test.beforeEach(async ({ page }) => {
    const getErrors = captureConsoleErrors(page);
    await adminLogin(page);
    await page.goto(`${BASE}/admin/venues`);
    await page.waitForSelector('h1:has-text("Manage Venues")');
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

  test('1. Page loads, table renders with venues', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Manage Venues');
    await expect(page.locator('table th')).toContainText(['Name', 'Address', 'Location', 'Courts', 'Actions']);
    const rows = page.locator('table tbody tr');
    await expect(rows.first()).toBeVisible();
  });

  test('2. Add venue - dialog opens, fills, submits, appears in table', async ({ page }) => {
    await page.click('button:has-text("Add Venue")');
    await page.waitForSelector('[role="dialog"]');
    await expect(page.locator('[role="dialog"]')).toBeVisible();

    await page.fill('input[name="name"]', testVenueName);
    await page.fill('input[name="address"]', testAddress);
    await page.fill('input[name="location"]', testLocation);

    await page.click('button[type="submit"]:has-text("Add Venue")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    await expect(page.locator(`table tbody >> text=${testVenueName}`)).toBeVisible();
  });

  test('3. Add venue - empty submit fires Zod validation errors', async ({ page }) => {
    await page.click('button:has-text("Add Venue")');
    await page.waitForSelector('[role="dialog"]');

    await page.click('button[type="submit"]:has-text("Add Venue")');

    // Zod should show field errors
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible(); // dialog stays open
    const fieldErrors = page.locator('[role="dialog"] [data-slot="form-field-error"], [role="dialog"] .field-error, [role="dialog"] [aria-invalid="true"]');
    const errorCount = await fieldErrors.count();
    console.log('Validation error elements found:', errorCount);
    expect(errorCount).toBeGreaterThan(0);
  });

  test('4. Edit venue - dialog pre-fills, changes name, saves, table updates', async ({ page }) => {
    // Ensure venue exists
    const venueExists = await page.locator(`table tbody >> text=${testVenueName}`).count() > 0;
    if (!venueExists) {
      await page.click('button:has-text("Add Venue")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', testVenueName);
      await page.fill('input[name="address"]', testAddress);
      await page.fill('input[name="location"]', testLocation);
      await page.click('button[type="submit"]:has-text("Add Venue")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    }

    const venueRow = page.locator(`table tbody tr:has-text("${testVenueName}")`);
    await expect(venueRow).toBeVisible();

    // Click edit (pencil icon button)
    await venueRow.locator('button').first().click();
    await page.waitForSelector('[role="dialog"]');

    // Verify pre-filled
    const nameInput = page.locator('input[name="name"]');
    await expect(nameInput).toHaveValue(testVenueName);

    const newName = `${testVenueName} - Edited`;
    await nameInput.clear();
    await nameInput.fill(newName);

    await page.click('button[type="submit"]:has-text("Save Changes")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    await expect(page.locator(`table tbody >> text=${newName}`)).toBeVisible();
  });

  test('5. Delete venue - confirm, row removed', async ({ page }) => {
    // Create venue to delete
    const deleteVenueName = `Delete Me ${stamp}`;
    await page.click('button:has-text("Add Venue")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', deleteVenueName);
    await page.fill('input[name="address"]', '456 Delete St, Makati');
    await page.fill('input[name="location"]', 'Metro Manila');
    await page.click('button[type="submit"]:has-text("Add Venue")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    const venueRow = page.locator(`table tbody tr:has-text("${deleteVenueName}")`);
    await expect(venueRow).toBeVisible();

    // Click delete (trash icon button - 2nd button in the actions cell)
    await venueRow.locator('button').nth(1).click({ force: true });

    // Wait for row removal
    await expect(page.locator(`table tbody >> text=${deleteVenueName}`)).not.toBeVisible();
  });

  test('6. Search - type, debounce 600ms, URL updates with ?search=, table filters', async ({ page }) => {
    // Ensure no dialog is open first
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    const searchInput = page.locator('input[type="search"]');
    await searchInput.click();
    await searchInput.fill('Downtown');

    // Wait for debounce (500ms) + navigation
    await page.waitForURL(/search=Downtown/, { timeout: 5000 });

    await expect(page).toHaveURL(/search=Downtown/);
    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    console.log(`Search "Downtown" returned ${count} rows`);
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
