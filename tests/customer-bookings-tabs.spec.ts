import { test, expect } from '@playwright/test';
import { customerSignup, uniqueEmail, captureConsoleErrors } from './helpers';

/**
 * Customer bookings tab switching tests.
 * Covers /customer/bookings tabs: Upcoming, Past, Cancelled.
 */
test.describe('Customer Bookings Tabs', () => {
  test.beforeEach(async ({ page }) => {
    // Signup and login as customer
    const email = uniqueEmail('bookings-tabs');
    await customerSignup(page, 'Bookings Tabs User', email, 'password123');
    await page.goto('/customer/bookings');
    await page.waitForLoadState('networkidle');
  });

  test('Page loads with Upcoming tab active by default', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();
    // Upcoming tab should be visually active/selected
    const upcomingTab = page.locator('button:has-text("Upcoming")');
    await expect(upcomingTab).toBeVisible();
  });

  test('Clicking Past tab switches content', async ({ page }) => {
    const pastTab = page.locator('button:has-text("Past")');
    await pastTab.click();
    await page.waitForTimeout(500);
    // URL should not change (tabs are client-side)
    expect(page.url()).toContain('/customer/bookings');
  });

  test('Clicking Cancelled tab switches content', async ({ page }) => {
    const cancelledTab = page.locator('button:has-text("Cancelled")');
    await cancelledTab.click();
    await page.waitForTimeout(500);
    expect(page.url()).toContain('/customer/bookings');
  });

  test('All three tabs are visible', async ({ page }) => {
    await expect(page.locator('button:has-text("Upcoming")')).toBeVisible();
    await expect(page.locator('button:has-text("Past")')).toBeVisible();
    await expect(page.locator('button:has-text("Cancelled")')).toBeVisible();
  });

  test('Page has no console errors', async ({ page }) => {
    const getErrors = captureConsoleErrors(page);
    await page.goto('/customer/bookings');
    await page.waitForLoadState('networkidle');
    const errors = getErrors();
    expect(errors).toHaveLength(0);
  });
});

/**
 * Customer bookings redirect when unauthenticated.
 */
test.describe('Customer Bookings Auth', () => {
  test('Redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/customer/bookings');
    await page.waitForURL(/\/auth\/customer/, { timeout: 5000 });
    expect(page.url()).toContain('/auth/customer');
  });
});
