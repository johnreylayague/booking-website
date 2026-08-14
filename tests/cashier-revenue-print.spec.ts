import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Smoke test for the /cashier/revenue Print button.
 *
 * Verifies:
 *   1. Print button renders alongside Export / Refresh.
 *   2. Clicking it adds `revenue-printing` to <body> so the CSS gate swaps
 *      screen chrome for the paper-style template.
 *   3. The paper template renders with the expected header + table.
 *   4. With print media emulated, only the paper template is visible and
 *      the screen UI is hidden.
 *
 * `window.print()` itself can't be exercised headlessly without dialog
 * flakiness, so we drive the gate directly by toggling the body class —
 * which is what the button does internally — and assert the resulting
 * DOM. The dialog behavior is the browser's contract, not ours.
 */

test.describe('Cashier revenue print', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('Print button is visible on /cashier/revenue', async ({ page }) => {
    await page.goto('/cashier/revenue');
    await expect(
      page.getByRole('button', { name: 'Print revenue report' })
    ).toBeVisible();
  });

  test('Print template swaps in when body class is set', async ({ page }) => {
    await page.goto('/cashier/revenue');

    // Sanity: paper template is in the DOM but hidden on screen.
    await expect(
      page.locator('.revenue-print-root .revenue-print-title')
    ).toHaveText('Revenue Report');

    // Toggle the same class the PrintButton adds, then emulate print media
    // to verify only the paper template shows.
    await page.evaluate(() =>
      document.body.classList.add('revenue-printing')
    );
    await page.emulateMedia({ media: 'print' });

    // Paper template visible (the title element is rendered).
    await expect(
      page.locator('.revenue-print-root .revenue-print-title')
    ).toBeVisible();

    // Screen UI hidden — the on-screen revenue heading should not render.
    await expect(page.getByRole('heading', { name: 'Revenue' })).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Print revenue report' })
    ).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Export revenue to Excel' })
    ).toBeHidden();
  });

  test('paper template shows period, total, and the booking table', async ({
    page,
  }) => {
    await page.goto('/cashier/revenue');
    await page.evaluate(() =>
      document.body.classList.add('revenue-printing')
    );
    await page.emulateMedia({ media: 'print' });

    // Hero summary values present.
    await expect(
      page.locator('.revenue-print-summary-value')
    ).toBeVisible();
    await expect(
      page.locator('.revenue-print-summary-meta')
    ).toBeVisible();

    // Table renders with the expected columns.
    const headers = page.locator('.revenue-print-table thead th');
    await expect(headers).toHaveCount(12);
    await expect(headers.nth(0)).toHaveText('Ref');
    await expect(headers.nth(3)).toHaveText('Customer');
    await expect(headers.nth(9)).toHaveText('Total');
  });

  test('afterprint cleanup removes body class', async ({ page }) => {
    await page.goto('/cashier/revenue');
    // Wait for the client to hydrate and register the `afterprint`
    // listener — without this, dispatching the event happens before the
    // listener exists and the cleanup never runs.
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      document.body.classList.add('revenue-printing');
      window.dispatchEvent(new Event('afterprint'));
    });
    const hasClass = await page.evaluate(() =>
      document.body.classList.contains('revenue-printing')
    );
    expect(hasClass).toBe(false);
  });
});