import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

test.describe('Cashier bookings pagination', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('today tab renders a pagination control with a results summary', async ({
    page,
  }) => {
    await page.goto('/cashier/bookings?tab=today');

    await expect(
      page.locator('text=/Showing \\d+ to \\d+ of \\d+ results/')
    ).toBeVisible();
    await expect(
      page.locator('button[aria-label="Go to next page"]')
    ).toBeVisible();
  });
});
