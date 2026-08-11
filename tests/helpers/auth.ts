import type { Page } from '@playwright/test';

/**
 * Re-exports adminLogin from the project's main helpers file.
 * Place new test-specific helpers in this directory.
 */
export { adminLogin } from '../helpers';

/**
 * Staff (cashier) sign-in helper.
 * Uses cashier@example.com which has staff.access permission.
 */
export async function signInAsStaff(page: Page): Promise<void> {
  const email = 'cashier@example.com';
  const password = 'Admin123!';

  // Determine base URL — support per-worktree port via env
  const base = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

  const loginUrl = `${base}/auth/staff/login`;
  await page.goto(loginUrl);
  await page.waitForLoadState('domcontentloaded');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  
  // Wait for navigation to /staff — better-auth router.push may not
  // trigger Playwright's auto-wait, so we pair waitForURL with a
  // load-state flush.
  await Promise.all([
    page.waitForURL(`${base}/staff/**`, { timeout: 15_000 }),
    page.waitForLoadState('networkidle'),
  ]);
}
