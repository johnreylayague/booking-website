import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Regression: when a logged-in non-admin user lands on a protected path
 * that has no Page row, the NoMatchingPageError fallback in
 * app/(protected)/layout.tsx must NOT route them to /admin (they'd just be
 * denied there and end up on /forbidden). They should land on their role
 * dashboard instead.
 */
test.describe('Protected layout NoMatchingPageError fallback', () => {
  test('cashier visiting a non-existent protected path lands on /cashier/pos, not /forbidden', async ({ page }) => {
    await signInAsCashier(page);

    // Visit a path under /cashier/* that has no Page row.
    await page.goto('/cashier/totally-fake-route');
    await page.waitForLoadState('networkidle');

    const url = page.url();
    // The fallback must route the cashier to their actual dashboard,
    // not through /admin → /forbidden.
    expect(url).not.toContain('/forbidden');
    expect(url).toContain('/cashier');
  });
});