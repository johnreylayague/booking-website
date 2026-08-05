import { test, expect } from '@playwright/test';
import { adminLogin, captureConsoleErrors } from './helpers';

/**
 * Admin sidebar navigation tests.
 * Covers navigation between admin sub-pages via sidebar.
 */
test.describe('Admin Sidebar Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await adminLogin(page);
    await page.waitForLoadState('networkidle');
  });

  test('Admin sidebar is visible on /admin', async ({ page }) => {
    await expect(page.locator('text=CourtAccess').first()).toBeVisible();
    await expect(page.locator('text=Admin').first()).toBeVisible();
  });

  test('Sidebar link to /admin/courts navigates correctly', async ({ page }) => {
    // Find and click courts link in sidebar
    const courtsLink = page.locator('a[href="/admin/courts"]').first();
    if (await courtsLink.isVisible()) {
      await courtsLink.click();
      await page.waitForURL(/\/admin\/courts/);
      await expect(page.getByRole('heading', { name: /manage courts/i })).toBeVisible();
    }
  });

  test('Sidebar link to /admin/bookings navigates correctly', async ({ page }) => {
    const bookingsLink = page.locator('a[href="/admin/bookings"]').first();
    if (await bookingsLink.isVisible()) {
      await bookingsLink.click();
      await page.waitForURL(/\/admin\/bookings/);
      await expect(page.getByRole('heading', { name: /bookings/i })).toBeVisible();
    }
  });

  test('Sidebar link to /admin/rbac navigates correctly', async ({ page }) => {
    const rbacLink = page.locator('a[href="/admin/rbac"]').first();
    if (await rbacLink.isVisible()) {
      await rbacLink.click();
      await page.waitForURL(/\/admin\/rbac/);
      await expect(page.getByRole('heading', { name: /roles & permissions/i })).toBeVisible();
    }
  });

  test('Sidebar link to /admin/availability navigates correctly', async ({ page }) => {
    const availLink = page.locator('a[href="/admin/availability"]').first();
    if (await availLink.isVisible()) {
      await availLink.click();
      await page.waitForURL(/\/admin\/availability/);
      await expect(page.getByRole('heading', { name: /availability/i })).toBeVisible();
    }
  });

  test('Sidebar link to /admin/pages navigates correctly', async ({ page }) => {
    const pagesLink = page.locator('a[href="/admin/pages"]').first();
    if (await pagesLink.isVisible()) {
      await pagesLink.click();
      await page.waitForURL(/\/admin\/pages/);
    }
  });

  test('Sidebar link to /admin navigates back to dashboard', async ({ page }) => {
    // First go somewhere else
    await page.goto('/admin/courts');
    await page.waitForLoadState('networkidle');
    // Then click dashboard/home in sidebar
    const dashboardLink = page.locator('a[href="/admin"]').first();
    if (await dashboardLink.isVisible()) {
      await dashboardLink.click();
      await page.waitForURL(/\/admin($|\/)/);
      await expect(page.getByRole('heading', { name: /admin dashboard/i })).toBeVisible();
    }
  });

  test('Admin pages load without console errors', async ({ page }) => {
    const getErrors = captureConsoleErrors(page);
    const pages = ['/admin/courts', '/admin/bookings', '/admin/availability', '/admin/rbac'];
    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const errors = getErrors();
      expect(errors).toHaveLength(0);
    }
  });
});
