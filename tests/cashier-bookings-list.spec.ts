import { test, expect, request } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Reset the TEST-* booking rows to their initial statuses between tests
 * so each action test starts from a known state. Direct SQL via the dev
 * server's mysql container.
 */
async function resetTestBookings() {
  const { execSync } = await import('node:child_process');
  execSync(
    `docker exec -i booking_website_booking_list-mariadb-1 mysql -uroot -pDefault123 court_booking -e "\
UPDATE booking SET status='CONFIRMED', checkedInAt=NULL WHERE referenceNumber IN ('TEST-1','TEST-2','TEST-3');\
UPDATE booking SET status='CHECKED_IN', checkedInAt=NOW() - INTERVAL 30 MINUTE WHERE referenceNumber='TEST-4';\
UPDATE booking SET status='NO_SHOW', checkedInAt=NULL WHERE referenceNumber='TEST-5';\
UPDATE booking SET status='CANCELLED' WHERE referenceNumber='TEST-6';\
UPDATE booking SET status='COMPLETED' WHERE referenceNumber='TEST-7';\
UPDATE booking SET status='CONFIRMED', checkedInAt=NULL WHERE referenceNumber IN ('TEST-8','TEST-9');"`,
    { stdio: 'ignore' }
  );
}

test.describe('Cashier booking list', () => {
  test.beforeEach(async () => {
    await resetTestBookings();
  });
  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('renders page with header, filters, and (seeded) bookings', async ({ page }) => {
    await page.goto('/cashier/booking-list');
    await expect(page.getByRole('heading', { name: 'Bookings' })).toBeVisible();
    await expect(page.getByLabel('Booking date')).toBeVisible();
    await expect(page.getByLabel('Status filter')).toBeVisible();
  });

  test('date defaults to today in PHT', async ({ page }) => {
    await page.goto('/cashier/booking-list');
    const dateInput = page.getByLabel('Booking date');
    const expected = new Date(Date.now() + 8 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];
    await expect(dateInput).toHaveValue(expected);
  });

  test('date filter narrows results', async ({ page }) => {
    await page.goto('/cashier/booking-list');
    const todayCount = await page.locator('tbody tr').count();
    const tomorrow = new Date(Date.now() + 8 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];
    await page.getByLabel('Booking date').fill(tomorrow);
    // URL may have other params (page=1, search=, status=). Match the date param only.
    await page.waitForURL((url) => url.searchParams.get('date') === tomorrow, {
      timeout: 15_000,
    });
    const tomorrowCount = await page.locator('tbody tr').count();
    expect(tomorrowCount).toBeLessThan(todayCount);
  });

  test('search by reference number', async ({ page }) => {
    await page.goto('/cashier/booking-list');
    await page.getByLabel('Search bookings').fill('TEST-1');
    await page.waitForTimeout(500);
    const rows = page.locator('tbody tr');
    await expect(rows.first()).toContainText('TEST-1');
    await expect(await rows.count()).toBeGreaterThan(0);
  });

  test('status filter to Checked In', async ({ page }) => {
    await page.goto('/cashier/booking-list?status=CHECKED_IN');
    const badges = page.locator('tbody tr td span:has-text("Checked In")');
    const count = await page.locator('tbody tr').count();
    expect(count).toBeGreaterThan(0);
    await expect(badges.first()).toBeVisible();
  });

  test('check-in button disabled before startAt', async ({ page }) => {
    // Seed a CONFIRMED booking with startTime 2 hours in the future.
    // Visit /cashier/booking and locate the row by reference number.
    await page.goto('/cashier/booking-list');
    const futureRow = page.locator('tbody tr', { hasText: 'TEST-1' });
    // Use locator with :has-text to include disabled buttons (getByRole excludes them by default).
    const button = futureRow.locator('button:has-text("Check-in")');
    await expect(button).toBeDisabled();
  });

  test('check-in success starts the countdown', async ({ page }) => {
    await page.goto('/cashier/booking-list');
    const row = page.locator('tbody tr', { hasText: 'TEST-2' });
    await row.locator('button:has-text("Check-in")').click();
    await expect(row.getByText(/^\d+:\d{2}$/)).toBeVisible({ timeout: 5000 });
  });

  test('no-show confirm flow locks the row', async ({ page }) => {
    await page.goto('/cashier/booking-list');
    const row = page.locator('tbody tr', { hasText: 'TEST-3' });
    await row.locator('button:has-text("No Show")').click();
    await page.getByRole('button', { name: 'Mark as No Show' }).click();
    await expect(row).toContainText('No Show · Locked');
  });

  test('page reflects new state without manual reload after check-in', async ({ page }) => {
    await page.goto('/cashier/booking-list');
    const row = page.locator('tbody tr', { hasText: 'TEST-9' });
    await row.locator('button:has-text("Check-in")').click();
    // After revalidatePath, the row should re-render with the Checked In badge.
    await expect(row).toContainText('Checked In', { timeout: 5000 });
  });

  test('empty day renders empty state', async ({ page }) => {
    await page.goto('/cashier/booking-list?date=2020-01-01');
    await expect(page.getByText(/No bookings found/)).toBeVisible();
  });
});
