import { test, expect, type Page } from '@playwright/test';

/**
 * Regression test for /admin/pages Edit-Page modal — sort order save.
 *
 * Bug: clicking "Save Changes" on the Edit Page modal returned
 *   "Invalid input: expected number, received string, on sort order"
 * because FormData delivers sortOrder as a string and the Zod schema
 * declared `z.number()` instead of `z.coerce.number()`.
 *
 * The fix is in `lib/schemas/page-schema.ts` (sortOrderSchema is now
 * `z.coerce.number().int().default(0)`). This test exercises the
 * Edit flow end-to-end to confirm the save no longer fails.
 *
 * Assumptions:
 *  - Dev server runs at http://localhost:3000
 *  - An admin user exists (ADMIN_EMAIL / ADMIN_PASSWORD)
 *  - The Pages tab has at least one seeded row (id=2, "/admin",
 *    sortOrder=10 — used as a stable target)
 */

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin123!';
const BASE = 'http://localhost:3000';

// Stable target: "/admin" row, sortOrder=10. We change to 999 so any
// future run still sees a delta (we restore after).
const TARGET_PATH = '/admin';
const ORIGINAL_SORT = 10;
const TEST_SORT = 999;

async function login(page: Page) {
  await page.goto(`${BASE}/auth/admin/login`);
  await page.locator('input[name="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[name="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/admin(\/|$)/, { timeout: 15_000 });
}

async function openEditForRow(page: Page, path: string) {
  const row = page.locator('tr', { hasText: path });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: /^edit$/i }).click();
}

test.describe('Admin Pages — sort order save', () => {
  test('editing sort order and clicking Save Changes no longer raises a Zod error', async ({
    page,
  }) => {
    await login(page);
    await page.goto(`${BASE}/admin/pages`);
    // Wait for the table to populate — proves the page is past auth
    // and has rendered the Pages tab.
    await expect(page.locator('table')).toBeVisible();
    await expect(page.getByText(TARGET_PATH)).toBeVisible();

    // Open the Edit modal for the /admin row.
    await openEditForRow(page, TARGET_PATH);

    // The Edit dialog uses displayName as the title and shows the
    // pathPattern in a code block. Change the Sort order input and save.
    const sortInput = page.locator('input[name="sortOrder"]');
    await expect(sortInput).toBeVisible();
    await sortInput.fill(String(TEST_SORT));

    await page.getByRole('button', { name: /save changes/i }).click();

    // The success path closes the modal and shows a success toast.
    // The failure path (the bug) would surface an error toast with the
    // Zod message. We assert NEITHER an error toast nor the dialog
    // staying open with a server-set sortOrder error.
    await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 10_000 });

    // Confirm the table now reflects TEST_SORT for that row.
    const updatedRow = page.locator('tr', { hasText: TARGET_PATH });
    await expect(updatedRow).toContainText(String(TEST_SORT));

    // Restore the original value to keep the seed stable across reruns.
    await openEditForRow(page, TARGET_PATH);
    const restoreInput = page.locator('input[name="sortOrder"]');
    await restoreInput.fill(String(ORIGINAL_SORT));
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 10_000 });
    await expect(page.locator('tr', { hasText: TARGET_PATH })).toContainText(
      String(ORIGINAL_SORT)
    );
  });
});