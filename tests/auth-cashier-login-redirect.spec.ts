import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Regression: cashier user with stale session cookie who navigates to
 * /auth/cashier/login must NOT be redirected to /forbidden.
 *
 * Root cause: AUTH_DASHBOARDS.CASHIER pointed to '/cashier' which had no
 * Page row. The protected layout's NoMatchingPageError fallback then
 * bounced logged-in non-admin users through /admin → /forbidden.
 *
 * This test signs in once, then revisits /auth/cashier/login to confirm
 * the public auth layout lands on the cashier POS (not /forbidden).
 */
test.describe('Cashier login redirect (regression)', () => {
  test('signed-in cashier visiting /auth/cashier/login lands on /cashier/pos', async ({ page }) => {
    // Sign in once to establish a session cookie.
    await signInAsCashier(page);
    await expect(page).not.toHaveURL(/\/forbidden/);

    // Revisit the login page — public auth layout should redirect the
    // already-signed-in cashier to their dashboard (/cashier/pos).
    await page.goto('/auth/cashier/login');
    await page.waitForLoadState('networkidle');

    // Must land on the cashier POS, NOT /forbidden.
    expect(page.url()).not.toContain('/forbidden');
    expect(page.url()).toContain('/cashier/pos');
  });
});