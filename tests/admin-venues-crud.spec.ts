import { test, expect } from '@playwright/test';

test.describe('Admin Venues CRUD', () => {
  const testVenueName = `Test Venue ${Date.now()}`;
  const testAddress = '123 Test Street, Test City';

  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:3004/admin/venues');
    // Wait for page to load
    await page.waitForSelector('h1:has-text("Manage Venues")');
  });

  test('should load venues list from database', async ({ page }) => {
    // Check that the page loads with the correct heading
    await expect(page.locator('h1')).toContainText('Manage Venues');

    // Check that the table has headers
    await expect(page.locator('table th')).toContainText(['Name', 'Address', 'Location', 'Courts', 'Actions']);

    // Check that seeded venues are displayed
    const tableRows = page.locator('table tbody tr');
    await expect(tableRows.first()).toBeVisible();
  });

  test('should add a new venue (CREATE)', async ({ page }) => {
    // Click the Add Venue button
    await page.click('button:has-text("Add Venue")');

    // Wait for dialog to open
    await page.waitForSelector('[role="dialog"]');

    // Fill in the form
    await page.fill('input[name="name"]', testVenueName);
    await page.fill('input[name="address"]', testAddress);
    await page.fill('input[name="location"]', 'Metro Manila');

    // Submit the form
    await page.click('button[type="submit"]:has-text("Add Venue")');

    // Wait for dialog to close and table to update
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // Verify the new venue appears in the table
    await expect(page.locator(`table tbody >> text=${testVenueName}`)).toBeVisible();
  });

  test('should edit an existing venue (UPDATE)', async ({ page }) => {
    // First add a venue if it doesn't exist
    const venueExists = await page.locator(`table tbody >> text="${testVenueName}"`).count() > 0;
    if (!venueExists) {
      // Add the venue first
      await page.click('button:has-text("Add Venue")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', testVenueName);
      await page.fill('input[name="address"]', testAddress);
      await page.fill('input[name="location"]', 'Metro Manila');
      await page.click('button[type="submit"]:has-text("Add Venue")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    }

    // Find the venue row and click edit
    const venueRow = page.locator(`table tbody tr:has-text("${testVenueName}")`);
    await expect(venueRow).toBeVisible();

    // Click the edit button (pencil icon)
    await venueRow.locator('button').first().click();

    // Wait for edit dialog to open
    await page.waitForSelector('[role="dialog"]');

    // Update the name
    const nameInput = page.locator('input[name="name"]');
    await nameInput.clear();
    await nameInput.fill(`${testVenueName} - Updated`);

    // Submit the form
    await page.click('button[type="submit"]:has-text("Save Changes")');

    // Wait for dialog to close
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });

    // Verify the updated name appears
    await expect(page.locator(`table tbody >> text="${testVenueName} - Updated"`)).toBeVisible();
  });

  test('should delete a venue (DELETE)', async ({ page }) => {
    // First add a venue if it doesn't exist
    const venueName = `${testVenueName}-delete-test`;
    let venueExists = await page.locator(`table tbody >> text="${venueName}"`).count() > 0;
    if (!venueExists) {
      // Add the venue first
      await page.click('button:has-text("Add Venue")');
      await page.waitForSelector('[role="dialog"]');
      await page.fill('input[name="name"]', venueName);
      await page.fill('input[name="address"]', 'Delete Test Address');
      await page.fill('input[name="location"]', 'Metro Manila');
      await page.click('button[type="submit"]:has-text("Add Venue")');
      await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
      venueExists = true;
    }

    // Find the venue row
    const venueRow = page.locator(`table tbody tr:has-text("${venueName}")`);
    await expect(venueRow).toBeVisible();

    // Click the delete button (trash icon)
    await venueRow.locator('button[type="submit"]').click();

    // Wait for the row to be removed
    await expect(page.locator(`table tbody >> text="${venueName}"`)).not.toBeVisible();
  });

  test('should perform full CRUD cycle', async ({ page }) => {
    const venueName = `${testVenueName}-full-crud`;
    const updatedName = `${venueName}-edited`;

    // CREATE
    await page.click('button:has-text("Add Venue")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', venueName);
    await page.fill('input[name="address"]', 'Full CRUD Address');
    await page.fill('input[name="location"]', 'Metro Manila');
    await page.click('button[type="submit"]:has-text("Add Venue")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    await expect(page.locator(`table tbody >> text="${venueName}"`)).toBeVisible();

    // READ - verify venue is in list
    const row = page.locator(`table tbody tr:has-text("${venueName}")`);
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
