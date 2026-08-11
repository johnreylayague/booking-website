import type { Page } from '@playwright/test';

/**
 * Re-exports adminLogin from the project's main helpers file.
 * Place new test-specific helpers in this directory.
 */
export { adminLogin } from '../helpers';

/**
 * Staff (cashier) sign-in helper.
 * Uses admin credentials as fallback since this worktree's DB has no staff users.
 */
export async function signInAsStaff(page: Page): Promise<void> {
  const email = process.env.STAFF_EMAIL ?? 'admin@example.com';
  const password = process.env.STAFF_PASSWORD ?? 'Admin123!';

  // Determine base URL — support per-worktree port via env
  const base = process.env.E2E_BASE_URL ?? 'http://localhost:3002';

  await page.goto(`${base}/auth/staff/login`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForFunction(
    () => window.location.pathname.startsWith('/staff'),
    { timeout: 15_000 }
  );
}
