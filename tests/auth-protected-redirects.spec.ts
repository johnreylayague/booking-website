import { test, expect } from '@playwright/test';
import {
  adminLogin,
  customerLogin,
  customerSignup,
  clearSession,
  uniqueEmail,
  captureConsoleErrors,
} from './helpers';

/**
 * Auth-protected redirect tests.
 * Covers redirect behavior when accessing protected routes without a session.
 * Complement to auth.spec.ts which covers form validation.
 */
test.describe('Auth Protected Redirects', () => {
  test('Admin /admin redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/auth\/admin\/login/, { timeout: 5000 });
    expect(page.url()).toContain('/auth/admin/login');
  });

  test('Admin /admin/courts redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/admin/courts');
    await page.waitForURL(/\/auth\/admin\/login/, { timeout: 5000 });
    expect(page.url()).toContain('/auth/admin/login');
  });

  test('Admin /admin/rbac redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/admin/rbac');
    await page.waitForURL(/\/auth\/admin\/login/, { timeout: 5000 });
    expect(page.url()).toContain('/auth/admin/login');
  });

  test('Staff /staff redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/staff');
    await page.waitForURL(/\/auth\/staff\/login/, { timeout: 5000 });
    expect(page.url()).toContain('/auth/staff/login');
  });

  test('Customer /customer/bookings redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/customer/bookings');
    await page.waitForURL(/\/auth\/customer/, { timeout: 5000 });
    expect(page.url()).toContain('/auth/customer');
  });

  test('Customer /customer/profile redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/customer/profile');
    await page.waitForURL(/\/auth\/customer/, { timeout: 5000 });
    expect(page.url()).toContain('/auth/customer');
  });

  test('Admin login then access admin — no redirect', async ({ page }) => {
    await adminLogin(page);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin/);
  });

  test('Customer login then access bookings — no redirect', async ({ page }) => {
    const email = uniqueEmail('redirect-test');
    await customerSignup(page, 'Redirect Test', email, 'password123');
    await page.goto('/customer/bookings');
    await expect(page).toHaveURL(/\/customer\/bookings/);
  });
});

/**
 * Forbidden page tests.
 */
test.describe('Forbidden Page', () => {
  test('Accessing protected page without permission shows /forbidden', async ({ page }) => {
    // Login as a customer and try to access admin
    const email = uniqueEmail('forbidden-test');
    await customerSignup(page, 'Forbidden User', email, 'password123');
    await page.goto('/admin');
    await page.waitForURL(/\/forbidden/, { timeout: 5000 });
    expect(page.url()).toContain('/forbidden');
  });
});

/**
 * Admin login page tests.
 * Complement to the adminLogin helper — tests the form itself.
 */
test.describe('Admin Login Page', () => {
  test('Shows error for invalid credentials', async ({ page }) => {
    await page.goto('/auth/admin/login');
    await page.waitForLoadState('networkidle');
    await page.locator('input[name="email"]').fill('notadmin@example.com');
    await page.locator('input[name="password"]').fill('wrongpassword');
    await page.getByRole('button', { name: /sign in/i }).click();
    // Should stay on login page and show error
    await expect(page).toHaveURL(/\/auth\/admin\/login/, { timeout: 5000 });
    const hasError =
      (await page.locator('[role="alert"]').count()) > 0 ||
      (await page.locator('[data-slot="field-error"]').count()) > 0;
    expect(hasError).toBeTruthy();
  });

  test('Successful admin login redirects to /admin', async ({ page }) => {
    await adminLogin(page);
    await expect(page).toHaveURL(/\/admin/);
    // Verify dashboard heading
    await expect(page.getByRole('heading', { name: /admin dashboard/i })).toBeVisible();
  });

  test('Admin login page has no console errors', async ({ page }) => {
    const getErrors = captureConsoleErrors(page);
    await page.goto('/auth/admin/login');
    await page.waitForLoadState('networkidle');
    const errors = getErrors();
    expect(errors).toHaveLength(0);
  });
});

/**
 * Staff login page tests.
 */
test.describe('Staff Login Page', () => {
  test('Staff login page loads without errors', async ({ page }) => {
    const getErrors = captureConsoleErrors(page);
    await page.goto('/auth/staff/login');
    await page.waitForLoadState('networkidle');
    const errors = getErrors();
    expect(errors).toHaveLength(0);
  });

  test('Shows error for invalid staff credentials', async ({ page }) => {
    await page.goto('/auth/staff/login');
    await page.waitForLoadState('networkidle');
    await page.locator('input[name="email"]').fill('notstaff@example.com');
    await page.locator('input[name="password"]').fill('wrongpassword');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/auth\/staff\/login/, { timeout: 5000 });
    const hasError =
      (await page.locator('[role="alert"]').count()) > 0 ||
      (await page.locator('[data-slot="field-error"]').count()) > 0;
    expect(hasError).toBeTruthy();
  });
});

/**
 * Session persistence and logout tests.
 */
test.describe('Session Management', () => {
  test('Logout clears session', async ({ page }) => {
    const email = uniqueEmail('logout-test');
    await customerSignup(page, 'Logout Test', email, 'password123');
    await page.goto('/customer/profile');
    await page.waitForLoadState('networkidle');
    // Click logout
    await page.locator('button:has-text("Logout")').first().click();
    await page.waitForTimeout(1000);
    // Session should be cleared
    await page.goto('/customer/profile');
    await page.waitForURL(/\/auth\/customer/, { timeout: 5000 });
  });

  test('Session persists across page navigations', async ({ page }) => {
    const email = uniqueEmail('session-test');
    await customerSignup(page, 'Session Test', email, 'password123');
    // Navigate around
    await page.goto('/');
    await page.goto('/customer/bookings');
    await expect(page).toHaveURL(/\/customer\/bookings/);
    await page.goto('/customer/profile');
    await expect(page).toHaveURL(/\/customer\/profile/);
  });
});
