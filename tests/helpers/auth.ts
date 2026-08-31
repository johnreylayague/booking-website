import type { Page } from '@playwright/test';

/**
 * Sign in as a cashier via the public login form.
 *
 * Reads credentials from `NEXT_PUBLIC_CASHIER_EMAIL` /
 * `NEXT_PUBLIC_CASHIER_PASSWORD` (mirroring what the cashier login form
 * pre-fills) so the same env-driven test setup works locally and in CI.
 *
 * Resolves once the user lands somewhere that isn't the login page.
 */
export async function signInAsCashier(page: Page): Promise<void> {
  await page.goto('/auth/cashier/login');

  await page
    .locator('input[name="email"]')
    .fill(process.env.NEXT_PUBLIC_CASHIER_EMAIL ?? '');
  await page
    .locator('input[name="password"]')
    .fill(process.env.NEXT_PUBLIC_CASHIER_PASSWORD ?? '');
  await page.getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL((url) => !url.pathname.includes('/login'));
}
