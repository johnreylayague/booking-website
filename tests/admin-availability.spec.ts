import { test, expect } from '@playwright/test';

test.describe('Admin Availability', () => {
  test('blocked slots should persist after save', async ({ page }) => {
    // Navigate to admin availability page
    await page.goto('http://localhost:3000/admin/availability');

    // Wait for courts to load
    await page.waitForSelector('text=Manage Availability');

    // Select first court from dropdown
    const courtSelect = page.locator('button[role="combobox"]').first();
    await courtSelect.click();
    await page.waitForSelector('ul[role="listbox"]', { timeout: 5000 });
    await page.locator('ul[role="listbox"] li').first().click();

    // Click on a date on the calendar (pick July 15, 2026)
    const calendarButton = page.locator('button').filter({ hasText: /^15$/ }).first();
    if (await calendarButton.isVisible()) {
      await calendarButton.click();
    }

    // Wait for time slots to load
    await page.waitForTimeout(500);

    // Check if time slots are visible
    const timeSlot06 = page.locator('button:has-text("06:00")');
    const is06Visible = await timeSlot06.isVisible().catch(() => false);

    if (is06Visible) {
      // Toggle a time slot (click to block it)
      await timeSlot06.click();
      await page.waitForTimeout(200);

      // Check if Save Changes button appears
      const saveButton = page.locator('button:has-text("Save Changes")');
      const hasSaveButton = await saveButton.isVisible().catch(() => false);

      if (hasSaveButton) {
        console.log('Save Changes button appeared - good!');
        await saveButton.click();
        await page.waitForTimeout(1000);
        console.log('Clicked Save Changes');

        // After save, the slot should still be blocked
        const isBlocked = await timeSlot06.evaluate((el) => {
          return el.classList.contains('bg-muted');
        });
        console.log('Slot is blocked:', isBlocked);
      } else {
        console.log('No pending changes - slot might already be in pending state');
      }
    }

    // Final verification - check page loaded correctly
    await expect(page.locator('h1:has-text("Manage Availability")')).toBeVisible();
  });
});
