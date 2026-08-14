import { test, expect } from '@playwright/test';

test.describe('Admin Sport Types CRUD', () => {
  const testSportTypeName = `Test Sport Type ${Date.now()}`;

  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:3004/admin/sport-types');
    // Wait for page to load
    await page.waitForSelector('h1:has-text("Manage Sport Types")');
  });

  test('should load sport types list from database', async ({ page }) => {
    // Check that the page loads with the correct heading
    await expect(page.locator('h1')).toContainText('Manage Sport Types');

    // Check that the table has headers
    await expect(page.locator('table th')).toContainText(['Name', 'Description', 'Courts', 'Actions']);

    // Check that seeded sport types are displayed
    const tableRows = page.locator('table tbody tr');
    await expect(tableRows.first()).toBeVisible();
  });

  test('should add a new sport type (CREATE)', async ({ page }) => {
    // Click the Add Sport Type button
    await page.click('button:has-text("Add Sport Type")');

    // Wait for dialog to open
    await page.waitForSelector('[role="dialog"]');

    // Fill in the form
    await page.fill('input[name="name"]', testSportTypeName);
    await page.fill('input[name="description"]', 'Test sport type description');

    // Submit the form
    await page.click('button[type="submit"]:has-text("Add Sport Type")');

    // Wait for dialog to close and table to update
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // Verify the new sport type appears in the table
    await expect(page.locator(`table tbody >> text=${testSportTypeName}`)).toBeVisible();
  });

  test('should edit an existing sport type (UPDATE)', async ({ page }) => {
    // First add a sport type if it doesn't exist
    const sportTypeExists = await page.locator(`table tbody >> text="${testSportTypeName}"`).count() > 0;
    if (!sportTypeExists) {
      // Add the sport type first
      await page.click('button:has-text("Add Sport Type")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', testSportTypeName);
      await page.click('button[type="submit"]:has-text("Add Sport Type")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    }

    // Find the sport type row and click edit
    const sportTypeRow = page.locator(`table tbody tr:has-text("${testSportTypeName}")`);
    await expect(sportTypeRow).toBeVisible();

    // Click the edit button (pencil icon)
    await sportTypeRow.locator('button').first().click();

    // Wait for edit dialog to open
    await page.waitForSelector('[role="dialog"]');

    // Update the name
    const nameInput = page.locator('input[name="name"]');
    await nameInput.clear();
    await nameInput.fill(`${testSportTypeName} - Updated`);

    // Submit the form
    await page.click('button[type="submit"]:has-text("Save Changes")');

    // Wait for dialog to close
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // Verify the updated name appears
    await expect(page.locator(`table tbody >> text="${testSportTypeName} - Updated"`)).toBeVisible();
  });

  test('should delete a sport type (DELETE)', async ({ page }) => {
    // First add a sport type if it doesn't exist
    const sportTypeName = `${testSportTypeName}-delete-test`;
    let sportTypeExists = await page.locator(`table tbody >> text="${sportTypeName}"`).count() > 0;
    if (!sportTypeExists) {
      // Add the sport type first
      await page.click('button:has-text("Add Sport Type")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', sportTypeName);
      await page.click('button[type="submit"]:has-text("Add Sport Type")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
      sportTypeExists = true;
    }

    // Find the sport type row
    const sportTypeRow = page.locator(`table tbody tr:has-text("${sportTypeName}")`);
    await expect(sportTypeRow).toBeVisible();

    // Click the delete button (trash icon)
    await sportTypeRow.locator('button[type="submit"]').click();

    // Wait for the row to be removed
    await expect(page.locator(`table tbody >> text="${sportTypeName}"`)).not.toBeVisible();
  });

  test('should perform full CRUD cycle', async ({ page }) => {
    const sportTypeName = `${testSportTypeName}-full-crud`;
    const updatedName = `${sportTypeName}-edited`;

    // CREATE
    await page.click('button:has-text("Add Sport Type")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', sportTypeName);
    await page.fill('input[name="description"]', 'Full CRUD description');
    await page.click('button[type="submit"]:has-text("Add Sport Type")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    await expect(page.locator(`table tbody >> text="${sportTypeName}"`)).toBeVisible();

    // READ - verify sport type is in list
    const row = page.locator(`table tbody tr:has-text("${sportTypeName}")`);
    await expect(row).toBeVisible();

    // UPDATE
    await row.locator('button').first().click();
    await page.waitForSelector('[role="dialog"]');
    const nameInput = page.locator('input[name="name"]');
    await nameInput.clear();
    await nameInput.fill(updatedName);
    await page.click('button[type="submit"]:has-text("Save Changes")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    await expect(page.locator(`table tbody >> text="${updatedName}"`)).toBeVisible();

    // DELETE
    const updatedRow = page.locator(`table tbody tr:has-text("${updatedName}")`);
    await updatedRow.locator('button[type="submit"]').click();
    await expect(page.locator(`table tbody >> text="${updatedName}"`)).not.toBeVisible();
  });
});
