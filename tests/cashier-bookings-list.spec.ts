import { test, expect } from './fixtures';
import { signInAsCashier } from './helpers/auth';

test.describe('Cashier booking list', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('renders page with header, filters, and (seeded) bookings', async ({ page }) => {
    await page.goto('/cashier/booking');
    await expect(page.getByRole('heading', { name: 'Bookings' })).toBeVisible();
    await expect(page.getByLabel('Booking date')).toBeVisible();
    await expect(page.getByLabel('Status filter')).toBeVisible();
  });

  test('date defaults to today in PHT', async ({ page }) => {
    await page.goto('/cashier/booking');
    const dateInput = page.getByLabel('Booking date');
    const expected = new Date(Date.now() + 8 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];
    await expect(dateInput).toHaveValue(expected);
  });

  test('date filter narrows results', async ({ page }) => {
    await page.goto('/cashier/booking');
    const todayCount = await page.locator('tbody tr').count();
    const tomorrow = new Date(Date.now() + 8 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];
    await page.getByLabel('Booking date').fill(tomorrow);
    await page.waitForURL(`**?date=${tomorrow}**`);
    const tomorrowCount = await page.locator('tbody tr').count();
    expect(tomorrowCount).toBeLessThan(todayCount);
  });

  test('search by reference number', async ({ page }) => {
    await page.goto('/cashier/booking');
    await page.getByLabel('Search bookings').fill('TEST-1-');
    await page.waitForTimeout(500);
    const rows = page.locator('tbody tr');
    await expect(rows.first()).toContainText('TEST-1-');
    await expect(await rows.count()).toBeGreaterThan(0);
  });

  test('status filter to Checked In', async ({ page }) => {
    await page.goto('/cashier/booking?status=CHECKED_IN');
    const badges = page.locator('tbody tr td span:has-text("Checked In")');
    const count = await page.locator('tbody tr').count();
    expect(count).toBeGreaterThan(0);
    await expect(badges.first()).toBeVisible();
  });

  test('check-in button disabled before startAt', async ({ page }) => {
    // Seed a CONFIRMED booking with startTime 2 hours in the future.
    // Visit /cashier/booking and locate the row by reference number.
    await page.goto('/cashier/booking');
    const futureRow = page.locator('tbody tr', { hasText: 'TEST-1' });
    const button = futureRow.getByRole('button', { name: /Check-in/ });
    await expect(button).toBeDisabled();
  });

  test('check-in success starts the countdown', async ({ page }) => {
    await page.goto('/cashier/booking');
    const row = page.locator('tbody tr', { hasText: 'TEST-2' });
    await row.getByRole('button', { name: 'Check-in' }).click();
    await expect(row.getByText(/^\d+:\d{2}$/)).toBeVisible({ timeout: 5000 });
  });

  test('no-show confirm flow locks the row', async ({ page }) => {
    await page.goto('/cashier/booking');
    const row = page.locator('tbody tr', { hasText: 'TEST-3' });
    await row.getByRole('button', { name: 'No Show' }).click();
    await page.getByRole('button', { name: 'Mark as No Show' }).click();
    await expect(row).toContainText('No Show · Locked');
  });

  test('page reflects new state without manual reload after check-in', async ({ page }) => {
    await page.goto('/cashier/booking');
    const row = page.locator('tbody tr', { hasText: 'TEST-9' });
    await row.getByRole('button', { name: 'Check-in' }).click();
    // After revalidatePath, the row should re-render with the Checked In badge.
    await expect(row).toContainText('Checked In', { timeout: 5000 });
  });

  test('empty day renders empty state', async ({ page }) => {
    await page.goto('/cashier/booking?date=2020-01-01');
    await expect(page.getByText(/No bookings found/)).toBeVisible();
  });
});
