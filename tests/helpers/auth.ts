import type { Page } from '@playwright/test';

/**
 * Re-exports adminLogin from the project's main helpers file.
 * Place new test-specific helpers in this directory.
 */
export { adminLogin } from '../helpers';

/**
 * Cashier sign-in helper.
 * Uses cashier@example.com which has cashier.access permission (after the
 * `prisma db seed` populates the user + staff-team group assignment).
 */
export async function signInAsCashier(page: Page): Promise<void> {
  const email = 'cashier@example.com';
  const password = 'Cashier123!';

  // Determine base URL — support per-worktree port via env
  const base = process.env.E2E_BASE_URL ?? 'http://localhost:3002';

  const loginUrl = `${base}/auth/cashier/login`;
  await page.goto(loginUrl);
  await page.waitForLoadState('domcontentloaded');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: 'Login as Cashier' }).click();

  // After sign-in the cashier layout loads. Wait for navigation
  // off the login route, then settle on networkidle.
  await page.waitForURL((url) => !url.pathname.includes('/auth/'), {
    timeout: 15_000,
  });
  await page.waitForLoadState('networkidle');
}
