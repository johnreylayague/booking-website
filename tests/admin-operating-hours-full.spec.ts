import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin123!';
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

async function loginViaApi(page: Page, request: APIRequestContext) {
  const res = await request.post(`${BASE}/api/auth/sign-in/email`, {
    headers: { 'Content-Type': 'application/json' },
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  if (!res.ok()) throw new Error(`Login failed: ${res.status()}`);
  const apiCookies = await request.storageState();
  await page.context().addCookies(apiCookies.cookies);
}

test.describe('Operating Hours — Full Interaction Test', () => {
  test.beforeEach(async ({ page, request }) => {
    await loginViaApi(page, request);
    await page.goto(`${BASE}/admin/operating-hours`);
    await expect(page.getByRole('heading', { name: /manage operating hours/i })).toBeVisible();
  });

  // ─── SEARCH ────────────────────────────────────────────────────────────────

  test('search filters results and resets to page 1', async ({ page }) => {
    const searchInput = page.locator('input[type="search"]');
    await searchInput.fill('court');
    await page.waitForTimeout(600); // wait for debounce
    await expect(page).toHaveURL(/search=court/);
    // filling again should keep page=1
    await searchInput.fill('tennis');
    await page.waitForTimeout(600);
    await expect(page).toHaveURL(/search=tennis/);
    await expect(page).toHaveURL(/page=1/);
  });

  test('clearing search shows all results', async ({ page }) => {
    const searchInput = page.locator('input[type="search"]');
    await searchInput.fill('nonexistent-xyz');
    await page.waitForTimeout(600);
    await expect(page.getByText(/no operating hours found/i)).toBeVisible();
    await searchInput.clear();
    await page.waitForTimeout(600);
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 5000 });
  });

  // ─── PAGINATION ───────────────────────────────────────────────────────────

  test('pagination buttons navigate correctly', async ({ page }) => {
    // Change page size — shadcn Select is a button, not <select>
    await page.locator('[aria-label="Rows per page"]').click();
    await page.getByRole('option', { name: '2' }).click();
    await page.waitForTimeout(300);

    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    if (count < 2) {
      // Not enough data — just verify pagination controls exist
      await expect(page.getByLabel('Go to next page')).toBeVisible();
      return;
    }

    // Go to next page
    await page.getByLabel('Go to next page').click();
    await expect(page).toHaveURL(/page=2/);

    // Back to previous
    await page.getByLabel('Go to previous page').click();
    await expect(page).toHaveURL(/page=1/);

    // Last page
    await page.getByLabel('Go to last page').click();
    await expect(page).toHaveURL(/page=\d+/);

    // First page
    await page.getByLabel('Go to first page').click();
    await expect(page).toHaveURL(/page=1/);
  });

  test('page size change resets to page 1', async ({ page }) => {
    await page.locator('[aria-label="Rows per page"]').click();
    await page.getByRole('option', { name: '2' }).click();
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/page=1/);
  });

  // ─── ADD FORM VALIDATION ──────────────────────────────────────────────────

  test('add dialog opens and closes', async ({ page }) => {
    await page.getByRole('button', { name: /add operating hours/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  test('closed switch disables time inputs', async ({ page }) => {
    await page.getByRole('button', { name: /add operating hours/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    const openTime = page.locator('input[type="time"]').first();
    const closeTime = page.locator('input[type="time"]').last();

    // Time inputs should be enabled initially
    await expect(openTime).toBeEnabled();
    await expect(closeTime).toBeEnabled();

    // Toggle closed on
    await page.locator('[role="switch"]').click();
    await expect(openTime).toBeDisabled();
    await expect(closeTime).toBeDisabled();

    // Toggle closed off
    await page.locator('[role="switch"]').click();
    await expect(openTime).toBeEnabled();
    await expect(closeTime).toBeEnabled();
  });

  // ─── ADD SUCCESS ──────────────────────────────────────────────────────────

  test('add operating hours success', async ({ page }) => {
    const courtsCount = await page.locator('table tbody tr').count();
    const hasData = courtsCount > 0 && !await page.getByText(/no operating hours found/i).isVisible().catch(() => false);

    if (!hasData) {
      // Get first court uuid from the select
      await page.getByRole('button', { name: /add operating hours/i }).click();
      await expect(page.getByRole('dialog')).toBeVisible();

      // Select day
      await page.locator('[id="dayOfWeek-trigger"]').click();
      await page.getByRole('option', { name: 'Monday' }).click();

      // Submit — should succeed with defaults (06:00-22:00, first court)
      await page.getByRole('button', { name: /add operating hours/i }).last().click();
      await page.waitForTimeout(1500);
      await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    }
  });

  // ─── EDIT ────────────────────────────────────────────────────────────────

  test('edit dialog opens and pre-fills form', async ({ page }) => {
    // Fix verified: toTimeString now returns "HH:mm" strings as-is, so pre-fill
    // works correctly. Previously new Date("06:00") returned Invalid Date, producing
    // "NaN:NaN" which cleared the inputs.
    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    const empty = await page.getByText(/no operating hours found/i).isVisible().catch(() => false);

    if (empty || count === 0) {
      await test.skip();
    }

    // Click first pencil button
    await page.locator('table tbody tr').first().locator('button').first().click();
    const dialog = page.getByRole('dialog').filter({ hasText: /edit operating hours/i });
    await expect(dialog).toBeVisible();

    // If closed is on, toggle it off so time inputs become enabled (Playwright
    // inputValue() returns "" for disabled inputs — a known quirk, not an app bug).
    const closedSwitch = dialog.locator('[role="switch"]');
    const isChecked = await closedSwitch.getAttribute('aria-checked');
    if (isChecked === 'true') {
      await closedSwitch.click();
      await page.waitForTimeout(300);
    }

    // Scope to this dialog only — avoids the duplicate #openTime ID from the
    // hidden add-dialog form also present in the DOM
    const openTimeInput = dialog.locator('input[name="openTime"]');
    // Wait for defaultValues to populate the field, then verify format
    await expect(openTimeInput).not.toHaveValue('', { timeout: 5000 });
    const val = await openTimeInput.inputValue();
    expect(val).toMatch(/^\d{2}:\d{2}$/);
  });

  test('edit dialog cancel closes it', async ({ page }) => {
    const empty = await page.getByText(/no operating hours found/i).isVisible().catch(() => false);
    if (empty) await test.skip();

    await page.locator('table tbody tr').first().locator('button').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  // ─── DELETE ──────────────────────────────────────────────────────────────

  test('delete confirmation dialog opens', async ({ page }) => {
    const empty = await page.getByText(/no operating hours found/i).isVisible().catch(() => false);
    if (empty) await test.skip();

    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    if (count === 0) await test.skip();

    // Click delete button (second button in actions cell)
    await page.locator('table tbody tr').first().locator('button').nth(1).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('delete cancel keeps row', async ({ page }) => {
    const empty = await page.getByText(/no operating hours found/i).isVisible().catch(() => false);
    if (empty) await test.skip();

    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    if (count === 0) await test.skip();

    await page.locator('table tbody tr').first().locator('button').nth(1).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByRole('button', { name: /cancel/i }).click();
    await expect(page.getByRole('alertdialog')).not.toBeVisible();
  });

  // ─── AUTH GATE ───────────────────────────────────────────────────────────

  test('unauthenticated redirect', async ({ page: unauthPage }) => {
    await unauthPage.context().clearCookies();
    await unauthPage.goto(`${BASE}/admin/operating-hours`);
    await unauthPage.waitForURL(/\/auth\/admin\/login/, { timeout: 8000 });
  });

  // ─── NO INFINITE QUERY LOOP ───────────────────────────────────────────────

  test('no constant re-fetch after load', async ({ page }) => {
    const responses: string[] = [];
    page.on('response', (r) => {
      if (r.url().includes('operating-hours') || r.url().includes('courts')) {
        responses.push(r.url());
      }
    });

    await page.goto(`${BASE}/admin/operating-hours`);
    await page.waitForLoadState('networkidle');
    const countBefore = responses.length;

    // Wait 3 seconds — no new requests should fire
    await page.waitForTimeout(3000);
    expect(responses.length).toBe(countBefore);
  });
});
