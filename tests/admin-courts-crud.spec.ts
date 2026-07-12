import { test, expect } from '@playwright/test';

test.describe('Admin Courts CRUD', () => {
  const testCourtName = `Test Court ${Date.now()}`;
  const testDescription = 'A test court for automated testing';

  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:3000/admin/courts');
    // Wait for page to load
    await page.waitForSelector('h1:has-text("Manage Courts")');
  });

  test('should load courts list from database', async ({ page }) => {
    // Check that the page loads with the correct heading
    await expect(page.locator('h1')).toContainText('Manage Courts');

    // Check that the table has headers
    await expect(page.locator('table th')).toContainText(['Name', 'Sport', 'Venue', 'Price', 'Actions']);

    // Check that seeded courts are displayed
    const tableRows = page.locator('table tbody tr');
    await expect(tableRows.first()).toBeVisible();
  });

  test('should add a new court (CREATE)', async ({ page }) => {
    // Click the Add Court button
    await page.click('button:has-text("Add Court")');

    // Wait for dialog to open
    await page.waitForSelector('[role="dialog"]');

    // Fill in the form - using pre-selected defaults for sport and venue
    await page.fill('input[name="name"]', testCourtName);
    await page.fill('textarea[name="description"]', testDescription);
    await page.fill('input[name="pricePerHour"]', '250');

    // Submit the form (sport and venue use default selections)
    await page.click('button[type="submit"]:has-text("Add Court")');

    // Wait for dialog to close and table to update
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // Verify the new court appears in the table
    await expect(page.locator(`table tbody >> text=${testCourtName}`)).toBeVisible();
  });

  test('should edit an existing court (UPDATE)', async ({ page }) => {
    // First add a court if it doesn't exist
    const courtExists = await page.locator(`table tbody >> text="${testCourtName}"`).count() > 0;
    if (!courtExists) {
      // Add the court first
      await page.click('button:has-text("Add Court")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', testCourtName);
      await page.fill('textarea[name="description"]', testDescription);
      await page.fill('input[name="pricePerHour"]', '250');
      await page.click('button[type="submit"]:has-text("Add Court")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    }

    // Find the court row and click edit
    const courtRow = page.locator(`table tbody tr:has-text("${testCourtName}")`);
    await expect(courtRow).toBeVisible();

    // Click the edit button (pencil icon)
    await courtRow.locator('button').first().click();

    // Wait for edit dialog to open
    await page.waitForSelector('[role="dialog"]');

    // Update the name
    const nameInput = page.locator('input[name="name"]');
    await nameInput.clear();
    await nameInput.fill(`${testCourtName} - Updated`);

    // Submit the form
    await page.click('button[type="submit"]:has-text("Save Changes")');

    // Wait for dialog to close
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // Verify the updated name appears
    await expect(page.locator(`table tbody >> text="${testCourtName} - Updated"`)).toBeVisible();
  });

  test('should delete a court (DELETE)', async ({ page }) => {
    // First add a court if it doesn't exist
    const courtName = `${testCourtName}-delete-test`;
    let courtExists = await page.locator(`table tbody >> text="${courtName}"`).count() > 0;
    if (!courtExists) {
      // Add the court first
      await page.click('button:has-text("Add Court")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', courtName);
      await page.fill('textarea[name="description"]', 'Court to be deleted');
      await page.fill('input[name="pricePerHour"]', '100');
      await page.click('button[type="submit"]:has-text("Add Court")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
      courtExists = true;
    }

    // Find the court row
    const courtRow = page.locator(`table tbody tr:has-text("${courtName}")`);
    await expect(courtRow).toBeVisible();

    // Click the delete button (trash icon) - it's the submit button in the row
    await courtRow.locator('button[type="submit"]').click();

    // Wait for the row to be removed
    await expect(page.locator(`table tbody >> text="${courtName}"`)).not.toBeVisible();
  });

  test('should perform full CRUD cycle', async ({ page }) => {
    const courtName = `${testCourtName}-full-crud`;
    const updatedName = `${courtName}-edited`;

    // CREATE
    await page.click('button:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', courtName);
    await page.fill('textarea[name="description"]', 'Full CRUD test');
    await page.fill('input[name="pricePerHour"]', '300');
    await page.click('button[type="submit"]:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    await expect(page.locator(`table tbody >> text="${courtName}"`)).toBeVisible();

    // READ - verify court is in list (just check name exists in row)
    const row = page.locator(`table tbody tr:has-text("${courtName}")`);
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
