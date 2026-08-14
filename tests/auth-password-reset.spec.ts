import { test, expect } from '@playwright/test';

test.describe('Password reset', () => {
  test('forgot-password shows validation error for invalid email', async ({ page }) => {
    await page.goto('/auth/forgot-password');
    // Clear and type character by character to ensure proper input events
    await page.locator('input[name="email"]').clear();
    await page.locator('input[name="email"]').type('not-an-email', { delay: 50 });
    await page.getByRole('button', { name: /send reset link/i }).click();
    // Wait for any validation state changes
    await page.waitForTimeout(3000);
    // Check for any error-related attribute or text
    const errorText = await page.locator('role=alert').count();
    expect(errorText).toBeGreaterThan(0);
  });

  test('forgot-password shows success message for any email (no enumeration)', async ({ page }) => {
    await page.goto('/auth/forgot-password');
    await page.locator('input[name="email"]').fill('does-not-exist@example.com');
    await page.getByRole('button', { name: /send reset link/i }).click();

    await expect(page.getByRole('status').getByText(/reset link has been sent/i)).toBeVisible();
  });

  test('reset-password without token shows invalid link message', async ({ page }) => {
    await page.goto('/auth/reset-password');
    await expect(page.locator('text=Invalid reset link')).toBeVisible();
  });

  test('reset-password with token shows new-password form', async ({ page }) => {
    await page.goto('/auth/reset-password?token=fake-token-for-render-check');
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('input[name="confirmPassword"]')).toBeVisible();
  });

  test('reset-password rejects mismatched passwords', async ({ page }) => {
    await page.goto('/auth/reset-password?token=fake-token-for-render-check');
    await page.locator('input[name="password"]').fill('password123');
    await page.locator('input[name="confirmPassword"]').fill('different456');
    await page.getByRole('button', { name: /reset password/i }).click();

    await expect(page.locator('text=Passwords do not match')).toBeVisible();
  });

  test('login forms have a "Forgot password?" link', async ({ page }) => {
    const routes = [
      '/auth/customer',
      '/auth/admin/login',
      '/auth/cashier/login',
      '/auth/staff/login',
    ];

    for (const route of routes) {
      await page.goto(route);
      const link = page.getByRole('link', { name: /forgot password/i });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', '/auth/forgot-password');
    }
  });
});
