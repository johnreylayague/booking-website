import { test, expect, type Page } from '@playwright/test';

/**
 * E2E coverage for the unified AdminPaginationClient on every admin page
 * that consumed the old DataTablePagination / pages-pagination variants.
 *
 *   Base URL:        http://localhost:3001 (overridden via E2E_BASE_URL env)
 *   Login route:     /auth/admin/login
 *   Pre-filled creds come from NEXT_PUBLIC_ADMIN_EMAIL / _PASSWORD,
 *   so the only required action is clicking "Login as Admin".
 *
 *   Pages under test: /admin/pages, /admin/courts, /admin/bookings,
 *   /admin/rbac (all four tabs).
 *
 *   Bookings has no in-page CRUD UI, so it only exercises search + pagination.
 */

const ADMIN_LOGIN_PATH = '/auth/admin/login';

const PAGINATION = {
  first: 'Go to first page',
  prev: 'Go to previous page',
  next: 'Go to next page',
  last: 'Go to last page',
} as const;

/**
 * Logs in as the seeded admin user. Waits until the admin shell is actually
 * visible (i.e. the auth cookie made it through SSR) before returning — the
 * form's `router.push('/admin')` can resolve before `getSessionUserDTO()`
 * recognizes the new session.
 */
async function loginAsAdmin(page: Page) {
  await page.goto(ADMIN_LOGIN_PATH);
  await page.getByRole('button', { name: /login as admin/i }).click();
  // Wait for the form's redirect to /admin, then for the "Admin Dashboard"
  // heading from app/(protected)/admin/page.tsx. We use a heading that
  // ONLY appears on the admin shell — a sidebar link like "Bookings" would
  // silently match the footer's "My Bookings" on the public layout.
  await page.waitForURL(/\/admin(\?|$|\/)/, { timeout: 15_000 });
  await expect(
    page.getByRole('heading', { name: /admin dashboard/i })
  ).toBeVisible({ timeout: 15_000 });
}

/**
 * Close any open modal/dialog by pressing Escape. More reliable than hunting
 * for a Cancel button which may be scrolled off-screen in tall add/edit forms.
 */
async function closeAnyOpenDialog(page: Page) {
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(150);
}

/**
 * Run the pagination trio (next, prev, change rows-per-page) on the current
 * page. Silently skips if the dataset only spans one page.
 */
async function runPaginationFlow(page: Page, label: string) {
  const pageInfo = page.getByText(/Page\s+\d+\s+of\s+\d+/i);
  await expect(pageInfo).toBeVisible();

  const ofMatch = (await pageInfo.innerText()).match(/of\s+(\d+)/i);
  const totalPages = ofMatch ? Number(ofMatch[1]) : 1;

  if (totalPages <= 1) {
    test.skip(true, `${label}: only one page of data — pagination skipped`);
    return;
  }

  // --- NEXT
  await page.getByRole('button', { name: PAGINATION.next }).click();
  await expect(page).toHaveURL(/[?&]page=2(\b|&)/);
  await expect(page.getByText(/Page\s+2\s+of\s+\d+/i)).toBeVisible();

  // --- PREV
  await page.getByRole('button', { name: PAGINATION.prev }).click();
  await expect(page).toHaveURL(/[?&]page=1(\b|&)|^[^?]*$/);
  await expect(page.getByText(/Page\s+1\s+of\s+\d+/i)).toBeVisible();

  // --- ROWS PER PAGE: 10 -> 25
  await page.getByRole('combobox', { name: /rows per page/i }).click();
  await page.getByRole('option', { name: '25' }).click();
  await expect(page).toHaveURL(/[?&]pageSize=25(\b|&)/);
  // Page should reset to 1 when size changes.
  await expect(page).toHaveURL(/[?&]page=1(\b|&)|^[^?]*$/);
}

// ---------------------------------------------------------------------------
// /admin/bookings  — pagination only (no CRUD UI in scope)
// ---------------------------------------------------------------------------
test('admin/bookings — search + pagination', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/bookings');
  await expect(page.getByRole('heading', { name: 'Bookings' })).toBeVisible();

  const search = page.getByPlaceholder(/search by reference/i);
  await expect(search).toBeVisible();
  await search.fill('test');
  await expect(search).toHaveValue('test');
  await search.fill('');

  await runPaginationFlow(page, 'bookings');
});

// ---------------------------------------------------------------------------
// /admin/pages  — search + edit (open/close) + add (open/close) + pagination
// ---------------------------------------------------------------------------
test('admin/pages — search, edit, add + pagination', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/pages');
  await expect(
    page.getByRole('heading', { name: 'Pages', exact: true })
  ).toBeVisible();

  const search = page.getByPlaceholder(/search pages/i);
  await expect(search).toBeVisible();
  await search.fill('home');
  await expect(search).toHaveValue('home');
  await search.fill('');

  // Edit row: click pencil, close.
  const editBtn = page
    .getByRole('button')
    .filter({ has: page.locator('svg.lucide-pencil') })
    .first();
  if (await editBtn.isVisible().catch(() => false)) {
    await editBtn.click();
    await closeAnyOpenDialog(page);
  }

  // Add dialog: open + close.
  const addBtn = page.getByRole('button', { name: /add page/i });
  if (await addBtn.isVisible().catch(() => false)) {
    await addBtn.click();
    await closeAnyOpenDialog(page);
  }

  await runPaginationFlow(page, 'pages');
});

// ---------------------------------------------------------------------------
// /admin/courts  — search + edit (open/close) + add (open/close) + pagination
// ---------------------------------------------------------------------------
test('admin/courts — search, edit, add + pagination', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/courts');
  await expect(
    page.getByRole('heading', { name: /manage courts/i })
  ).toBeVisible();

  const search = page.getByPlaceholder(/search courts/i);
  await expect(search).toBeVisible();
  await search.fill('basketball');
  await expect(search).toHaveValue('basketball');
  await search.fill('');

  // Edit row: pencil -> close.
  const editBtn = page
    .getByRole('button')
    .filter({ has: page.locator('svg.lucide-pencil') })
    .first();
  if (await editBtn.isVisible().catch(() => false)) {
    await editBtn.click();
    await closeAnyOpenDialog(page);
  }

  // Add dialog: open + close.
  const addBtn = page.getByRole('button', { name: /add court/i });
  if (await addBtn.isVisible().catch(() => false)) {
    await addBtn.click();
    await closeAnyOpenDialog(page);
  }

  await runPaginationFlow(page, 'courts');
});

// ---------------------------------------------------------------------------
// /admin/rbac  — pagination on every tab
// CRUD dialogs vary per tab and pull lookups (permissions/groups/roles) so
// the focus here is pagination, which is the actual point of this PR.
// ---------------------------------------------------------------------------
test('admin/rbac — pagination on every tab', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/rbac');
  await expect(
    page.getByRole('heading', { name: /roles.*permissions/i })
  ).toBeVisible();

  const TABS = ['Roles', 'Permissions', 'Groups', 'Users'] as const;

  for (const tabName of TABS) {
    const tab = page.getByRole('tab', {
      name: new RegExp(`^${tabName}$`, 'i'),
    });
    // Default tab is "roles" — clicking the already-selected tab is a no-op
    // for the Base UI Tabs component. Skip both the click and the URL
    // assertion in that case.
    const isAlreadyActive =
      (await tab.getAttribute('aria-selected')) === 'true';
    if (!isAlreadyActive) {
      await tab.click();
      await expect(page).toHaveURL(new RegExp(`tab=${tabName.toLowerCase()}`));
    } else {
      // Still confirm we're actually on the right tab via aria-selected.
      await expect(tab).toHaveAttribute('aria-selected', 'true');
    }

    // Each tab's RbacTabSearch exposes aria-label like "Search {tab}".
    const search = page.getByLabel(
      new RegExp(`search ${tabName.toLowerCase()}`, 'i')
    );
    if (await search.isVisible().catch(() => false)) {
      await search.fill('a');
      await expect(search).toHaveValue('a');
      await search.fill('');
    }

    await runPaginationFlow(page, `rbac/${tabName}`);
  }
});
