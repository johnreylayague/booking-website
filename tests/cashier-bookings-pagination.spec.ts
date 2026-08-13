import { test, expect, type Page } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

const CONTAINER = 'booking_website-mariadb-1';
const MYSQL = `mysql -uroot -pDefault123 court_booking -e`;

/** Today's date in PHT (UTC+8) as YYYY-MM-DD. */
function phtToday(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().split('T')[0];
}

/**
 * Seed 30 bookings for today so the Today's tab is guaranteed at least
 * 3 pages at pageSize=10 regardless of what else is in the database.
 *
 * profileId 5 is a walk-in profile (no linked user), so these rows carry
 * no customer email and stay out of the Online tab — seeding here cannot
 * skew the Online tab's counts.
 *
 * Times cycle through 06:00-07:00 .. 09:00-10:00 across courts 1-3.
 * Overlaps are fine: direct SQL bypasses the booking action's slot check,
 * and pagination does not care about slot validity.
 */
async function seedPaginationBookings() {
  const { execSync } = await import('node:child_process');
  const date = phtToday();

  const values = Array.from({ length: 30 }, (_, i) => {
    const hour = 6 + (i % 4);
    const courtId = (i % 3) + 1;
    const start = String(hour).padStart(2, '0') + ':00:00';
    const end = String(hour + 1).padStart(2, '0') + ':00:00';
    return `('page-seed-${i}', 'TEST-PAGE-${i}', 'page-seed-idemp-${i}', ${courtId}, '${date}', '${start}', '${end}', 1, 600.00, 0.00, 600.00, 'CONFIRMED', NULL, NOW(), 5)`;
  }).join(',');

  execSync(
    `docker exec -i ${CONTAINER} ${MYSQL} "INSERT INTO booking (id, referenceNumber, idempotencyKey, courtId, date, startTime, endTime, duration, subtotal, convenienceFee, total, status, checkedInAt, createdAt, profileId) VALUES ${values} ON DUPLICATE KEY UPDATE status=status;"`,
    { stdio: 'ignore' }
  );
}

async function cleanupPaginationBookings() {
  const { execSync } = await import('node:child_process');
  execSync(
    `docker exec -i ${CONTAINER} ${MYSQL} "DELETE FROM booking WHERE referenceNumber LIKE 'TEST-PAGE-%';"`,
    { stdio: 'ignore' }
  );
}

/** Parse the "Showing X to Y of Z results" summary into numbers. */
async function readSummary(
  page: Page
): Promise<{ start: number; end: number; total: number }> {
  const text = await page
    .locator('text=/Showing \\d+ to \\d+ of \\d+ results/')
    .first()
    .textContent();
  const match = text?.match(/Showing\s+(\d+)\s+to\s+(\d+)\s+of\s+(\d+)\s+results/);
  if (!match) throw new Error(`Could not parse pagination summary: ${text}`);
  return {
    start: Number(match[1]),
    end: Number(match[2]),
    total: Number(match[3]),
  };
}

/** Count rendered data rows, excluding the "No bookings found." empty row. */
async function countDataRows(page: Page): Promise<number> {
  const rows = page.locator('tbody tr');
  const n = await rows.count();
  if (n === 1) {
    const text = await rows.first().textContent();
    if (text?.includes('No bookings found')) return 0;
  }
  return n;
}

test.describe('Cashier bookings pagination', () => {
  test.beforeAll(async () => {
    await seedPaginationBookings();
  });

  test.afterAll(async () => {
    await cleanupPaginationBookings();
  });

  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('defaults to 10 rows on the first page', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');

    const { start, end, total } = await readSummary(page);
    expect(start).toBe(1);
    expect(total).toBeGreaterThan(20); // seeded 30, so at least 3 pages

    const rowCount = await countDataRows(page);
    expect(rowCount).toBe(Math.min(10, total));
    expect(end - start + 1).toBe(rowCount);
  });

  test('next page advances the window by one page size', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');
    const { total } = await readSummary(page);

    await page.locator('button[aria-label="Go to next page"]').click();
    await page.waitForURL(/page=2/);

    const after = await readSummary(page);
    expect(after.start).toBe(11);
    expect(after.total).toBe(total);
    expect(await countDataRows(page)).toBe(Math.min(10, total - 10));
  });

  test('last page ends exactly on the total', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');

    await page.locator('button[aria-label="Go to last page"]').click();
    await page.waitForURL(/page=\d+/);

    const { start, end, total } = await readSummary(page);
    expect(end).toBe(total);
    expect(await countDataRows(page)).toBe(total - start + 1);
  });

  test('first-page chevron returns to the start', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=3');

    await page.locator('button[aria-label="Go to first page"]').click();
    await page.waitForURL(/page=1/);

    const { start } = await readSummary(page);
    expect(start).toBe(1);
  });

  test('boundary buttons are disabled at each end', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');
    await expect(
      page.locator('button[aria-label="Go to first page"]')
    ).toBeDisabled();
    await expect(
      page.locator('button[aria-label="Go to previous page"]')
    ).toBeDisabled();

    await page.locator('button[aria-label="Go to last page"]').click();
    await page.waitForURL(/page=\d+/);

    await expect(
      page.locator('button[aria-label="Go to next page"]')
    ).toBeDisabled();
    await expect(
      page.locator('button[aria-label="Go to last page"]')
    ).toBeDisabled();
  });

  test('changing rows per page resets to page 1', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=3');

    await page.locator('button[aria-label="Rows per page"]').click();
    await page.waitForSelector('[role="listbox"]', { state: 'visible' });
    await page.locator('[role="option"]:visible').filter({ hasText: '25' }).click();

    await page.waitForURL(/pageSize=25/);
    await expect(page).toHaveURL(/page=1/);

    const { total } = await readSummary(page);
    expect(await countDataRows(page)).toBe(Math.min(25, total));
  });

  test('switching tabs clears the page number', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=3');

    await page.getByRole('tab', { name: 'Online' }).click();
    await page.waitForURL((url) => url.searchParams.get('tab') === 'online');

    expect(new URL(page.url()).searchParams.get('page')).toBeNull();

    const { start, total } = await readSummary(page);
    expect(start).toBe(total === 0 ? 0 : 1);
  });

  test('rows per page survives a tab switch', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&pageSize=25');

    await page.getByRole('tab', { name: 'Upcoming' }).click();
    await page.waitForURL((url) => url.searchParams.get('tab') === 'upcoming');

    await expect(page).toHaveURL(/pageSize=25/);
  });

  test('summary arithmetic holds on every tab, including empty ones', async ({
    page,
  }) => {
    for (const tab of ['today', 'upcoming', 'online']) {
      await page.goto(`/cashier/bookings?tab=${tab}`);

      const { start, end, total } = await readSummary(page);
      const rowCount = await countDataRows(page);

      if (total === 0) {
        // This is the empty-state guard: an unguarded startItem would
        // render "Showing 1 to 0 of 0 results" here.
        expect(start).toBe(0);
        expect(end).toBe(0);
        expect(rowCount).toBe(0);
      } else {
        expect(end - start + 1).toBe(rowCount);
      }
    }
  });

  test('out-of-range page clamps to the last page', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=99');

    const { end, total } = await readSummary(page);
    expect(end).toBe(total);
    expect(await countDataRows(page)).toBeGreaterThan(0);
  });
});
