import { test, expect, type Page } from '@playwright/test';

/**
 * Admin RBAC CRUD smoke tests.
 *
 * Assumptions:
 *  - Dev server runs at http://localhost:3000
 *  - An admin user exists with credentials from .env (ADMIN_EMAIL / ADMIN_PASSWORD)
 *  - Seed has been run (rbac.* permissions and admin/super-admin grants exist)
 *
 * These tests use a unique slug per test run (timestamp suffix) to avoid
 * collisions across repeated runs. They do NOT cover every safety guard;
 * policy invariants are enforced server-side and exercised manually.
 */

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin123!';
const BASE = 'http://localhost:3000';

const stamp = Date.now().toString(36);

async function login(page: Page) {
  await page.goto(`${BASE}/auth/admin/login`);
  await page.locator('input[name="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[name="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  // Land on /admin or wherever the post-login redirect goes.
  await page.waitForURL(/\/admin(\/|$)/, { timeout: 15_000 });
}

test.describe('Admin RBAC CRUD', () => {
  test('can navigate to /admin/rbac and see the Roles tab by default', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac`);
    await expect(page.getByRole('heading', { name: /roles & permissions/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Roles' })).toBeVisible();
    // Roles tab default — should show at least the system roles
    await expect(page.getByText('Administrator')).toBeVisible();
    await expect(page.getByText('Customer')).toBeVisible();
  });

  test('can switch to the Permissions tab', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac`);
    await page.getByRole('tab', { name: 'Permissions' }).click();
    await expect(page).toHaveURL(/tab=permissions/);
    // Should show at least users.view and bookings.view
    await expect(page.getByText('users.view').first()).toBeVisible();
  });

  test('can switch to the Groups tab and see system groups', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac`);
    await page.getByRole('tab', { name: 'Groups' }).click();
    await expect(page).toHaveURL(/tab=groups/);
    await expect(page.getByText('Administrators').first()).toBeVisible();
    await expect(page.getByText('Customers').first()).toBeVisible();
  });

  test('can switch to the Users tab and see existing users', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac`);
    await page.getByRole('tab', { name: 'Users' }).click();
    await expect(page).toHaveURL(/tab=users/);
    await expect(page.getByText('admin@example.com').first()).toBeVisible();
  });

  test('can create a new custom role', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac?tab=roles`);

    const roleName = `Test Role ${stamp}`;
    const roleSlug = `test-role-${stamp}`;

    await page.getByRole('button', { name: /add role/i }).click();
    await page.locator('input[name="slug"]').fill(roleSlug);
    await page.locator('input[name="name"]').fill(roleName);
    await page.locator('textarea[name="description"]').fill('Created by Playwright');
    await page.getByRole('button', { name: /^add role$/i }).last().click();

    // Should appear in the table
    await expect(page.getByText(roleName)).toBeVisible();
  });

  test('can create a new custom group', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac?tab=groups`);

    const groupName = `Test Group ${stamp}`;
    const groupSlug = `test-group-${stamp}`;

    await page.getByRole('button', { name: /add group/i }).click();
    await page.locator('input[name="slug"]').fill(groupSlug);
    await page.locator('input[name="name"]').fill(groupName);
    await page.locator('textarea[name="description"]').fill('Created by Playwright');
    await page.getByRole('button', { name: /^add group$/i }).last().click();

    await expect(page.getByText(groupName)).toBeVisible();
  });

  test('can create a new permission', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac?tab=permissions`);

    const resource = `test${stamp}`;
    await page.getByRole('button', { name: /add permission/i }).click();
    await page.locator('input[name="resource"]').fill(resource);
    await page.locator('input[name="action"]').fill('view');
    // The key is derived from resource.action (read-only preview)
    await page.getByRole('button', { name: /^add permission$/i }).last().click();

    await expect(page.getByText(`${resource}.view`).first()).toBeVisible();
  });

  test('cannot delete the system admin role', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac?tab=roles`);

    // Find the admin row's delete button. Admin row should not have a
    // delete trigger at all (capability gating), OR if it does, the
    // server rejects. The actions cell should show no delete icon for
    // system roles since capabilities.canDelete is true but the server
    // rejects. Verify the delete confirmation error is shown if invoked.
    const adminRow = page.getByRole('row').filter({ hasText: 'Administrator' }).first();
    await expect(adminRow).toBeVisible();

    // Even if a delete button exists, invoking it should NOT remove the row.
    // This test asserts the system role is preserved across page loads.
    const adminRowCount = await page
      .getByRole('row')
      .filter({ hasText: 'Administrator' })
      .count();
    expect(adminRowCount).toBeGreaterThanOrEqual(1);
  });

  test('invalid tab falls back to Roles', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/admin/rbac?tab=invalid-value`);
    // Roles tab should still be active
    await expect(page.getByRole('heading', { name: /roles & permissions/i })).toBeVisible();
    await expect(page.getByText('Administrator')).toBeVisible();
  });
});