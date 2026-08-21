// tests/cashier-pos-hour-display.spec.ts
import { test, expect, type Page } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3002';
const POS_URL = `${BASE}/cashier/pos`;

/**
 * Regression: a booking at PHT 22:00 must show as hour 22:00 booked on the
 * slot grid, not hour 06:00 (the bug fixed by splitting `getHourPht`).
 *
 * We book hour 22:00 via the POS UI (cashier flow) so the booking is stored
 * in MariaDB. After confirming, we reload and assert the slot grid reflects
 * the correct hour as booked.
 *
 * The walk-in customer + cash payment path is used because it requires no
 * pre-seeded customer profile.
 */
test('regression: PHT 22:00 booking shows as 22:00 booked, not 06:00', async ({ page }) => {
  await signInAsCashier(page);

  await page.goto(POS_URL);
  await page.waitForLoadState('networkidle');

  // Find Court 3 card and click it to open the slot grid.
  // Use the first court whose name contains "Court 3".
  const court3Card = page
    .locator('[data-testid^="cashier-court-card-"]')
    .filter({ hasText: 'Court 3' })
    .first();
  await expect(court3Card).toBeVisible({ timeout: 10_000 });
  const cardTestid = await court3Card.getAttribute('data-testid');
  if (!cardTestid) throw new Error('Court 3 card has no data-testid');
  const courtUuid = cardTestid.replace('cashier-court-card-', '');
  await court3Card.click();
  await page.waitForLoadState('networkidle');

  // Pick hour 22 slot (the regression target).
  const slot22 = page.locator(`[data-testid="cashier-hour-slot-${courtUuid}-22"]`);
  await expect(slot22, 'hour 22 must be available to select').toBeVisible();
  await slot22.click();

  // Fill in walk-in customer.
  await expect(page.getByTestId('cashier-add-walk-in-btn')).toBeVisible();
  await page.getByTestId('cashier-add-walk-in-btn').click();
  await expect(page.getByRole('dialog', { name: 'Add Walk-in Customer' })).toBeVisible();
  await page.getByTestId('cashier-walk-in-fullname-input').fill('Regression Walkin');
  await page.getByTestId('cashier-walk-in-phone-input').fill('+639170001999');
  await page.getByRole('button', { name: 'Create Customer' }).click();
  await expect(page.getByRole('dialog', { name: 'Add Walk-in Customer' })).toBeHidden();

  // Open payment dialog and pay with cash.
  await page.getByTestId('cashier-payment-cta').click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeVisible();
  await page.getByTestId('cashier-cash-tendered-input').fill('99999');
  await page.getByRole('button', { name: 'Confirm Payment' }).click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeHidden();

  // Confirm the booking.
  const confirmBtn = page.getByTestId('cashier-confirm-booking-btn');
  await expect(confirmBtn).toBeEnabled();
  await confirmBtn.click();
  await expect(
    page.locator('[data-sonner-toast]').filter({ hasText: /Booking .+ confirmed/i }),
  ).toBeVisible({ timeout: 10_000 });

  // Reload the page — the snapshot re-fetches and hour 22 should now be
  // disabled / struck-through. Hour 6 must NOT be marked as booked.
  await page.goto(POS_URL);
  await page.waitForLoadState('networkidle');

  // Re-open Court 3 slot grid.
  const reloadedCourt3Card = page
    .locator('[data-testid^="cashier-court-card-"]')
    .filter({ hasText: 'Court 3' })
    .first();
  await reloadedCourt3Card.click();
  await page.waitForLoadState('networkidle');

  // 22:00 must be present, disabled, and struck-through (booked).
  const reloadedSlot22 = page.locator(`[data-testid="cashier-hour-slot-${courtUuid}-22"]`);
  await expect(reloadedSlot22).toBeVisible();
  await expect(reloadedSlot22).toBeDisabled();
  await expect(reloadedSlot22).toHaveClass(/line-through/);

  // 06:00 must NOT be marked as booked (the bug would mark it so).
  const reloadedSlot06 = page.locator(`[data-testid="cashier-hour-slot-${courtUuid}-6"]`);
  await expect(reloadedSlot06).toBeVisible();
  await expect(reloadedSlot06).not.toHaveClass(/line-through/);
});
