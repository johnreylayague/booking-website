import type { Page } from '@playwright/test';

/**
 * Admin login helper.
 * Fills credentials and waits to land on /admin.
 */
export async function adminLogin(page: Page): Promise<void> {
  const email = process.env.ADMIN_EMAIL ?? 'admin@example.com';
  const password = process.env.ADMIN_PASSWORD ?? 'Admin123!';

  await page.goto('/auth/admin/login');
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  // Use exact match to avoid matching "Sign In" in banner/sidebar
  await page.getByRole('button', { name: /login as admin/i }).click();
  // Wait for URL to leave /auth AND stabilize (not just match the regex on callback URL)
  await page.waitForURL((url) => !url.toString().includes('/auth'), { timeout: 15_000 });
  await page.waitForLoadState('networkidle');
}

/**
 * Customer login helper (existing account).
 * Fills credentials and waits for navigation away from /auth.
 */
export async function customerLogin(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/auth/customer');
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').clear();
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').clear();
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button:has-text("Login as Customer")').click();
  await page.waitForLoadState('networkidle');
}

/**
 * Customer signup helper.
 * Goes to /auth/customer?tab=signup, fills form, waits for ?tab=login.
 */
export async function customerSignup(
  page: Page,
  name: string,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/auth/customer?tab=signup');
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button:has-text("Create Account")').click();
  // Wait for ?tab=login query param (signup success switches back to login tab)
  await page.waitForURL(/\?tab=login/, { timeout: 15_000 });
}

/**
 * Staff login helper.
 */
export async function staffLogin(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/auth/staff/login');
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  // Use exact match to avoid matching "Sign In" in banner/sidebar
  await page.getByRole('button', { name: /login as staff/i }).click();
  // Wait for URL to leave /auth AND stabilize (not just match the regex on callback URL)
  await page.waitForURL((url) => !url.toString().includes('/auth'), { timeout: 15_000 });
  await page.waitForLoadState('networkidle');
}

/**
 * Verify session is active and belongs to expected email.
 */
export async function verifySession(
  page: Page,
  expectedEmail?: string,
): Promise<Record<string, unknown>> {
  const response = await page.request.get('/api/auth/get-session');
  if (!response.ok()) {
    throw new Error(`Session API returned ${response.status()}`);
  }
  const session = await response.json();
  if (!session) {
    throw new Error('Session is null — not logged in');
  }
  if (expectedEmail && session.user?.email !== expectedEmail) {
    throw new Error(
      `Session email mismatch: expected ${expectedEmail}, got ${session.user?.email}`,
    );
  }
  return session as Record<string, unknown>;
}

/**
 * Clear session by removing session cookies.
 */
export async function clearSession(page: Page): Promise<void> {
  const cookies = await page.context().cookies();
  const sessionCookie = cookies.find((c) => c.name.includes('session_token'));
  if (sessionCookie) {
    await page.context().clearCookies({ name: sessionCookie.name });
  }
}

/**
 * Generate a unique test email based on a prefix and current timestamp.
 */
export function uniqueEmail(prefix = 'test'): string {
  return `${prefix}${Date.now()}@example.com`;
}

/**
 * Generate a unique slug based on a prefix and current timestamp.
 */
export function uniqueSlug(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}`;
}

/**
 * Collect console errors during an async action.
 * Returns a function that retrieves the collected errors.
 */
export function captureConsoleErrors(
  page: Page,
): () => string[] {
  const errors: string[] = [];
  const handler = (msg: { type: () => string; text: () => string }) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  };
  page.on('console', handler);
  return () => {
    page.off('console', handler);
    return errors;
  };
}
