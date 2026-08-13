import { test, expect /*, type Page */ } from '@playwright/test';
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
 * Same seed as `cashier-bookings-pagination.spec.ts` so the seeded rows
 * survive across the two suites.
 */
async function seedFilterBookings() {
  const { execSync } = await import('node:child_process');
  const date = phtToday();

  const values = Array.from({ length: 30 }, (_, i) => {
    const hour = 6 + (i % 4);
    const courtId = (i % 3) + 1;
    const start = String(hour).padStart(2, '0') + ':00:00';
    const end = String(hour + 1).padStart(2, '0') + ':00:00';
    // Alternate walk-in (profile 5, no userId) and online (profile 35,
    // has userId) so the CHANNEL facets have non-zero counts on both sides.
    const profileId = i % 2 === 0 ? 5 : 35;
    // Column order matches cashier-bookings-pagination.spec.ts (which
    // is the working real-life schema order against this Docker setup).
    return `('page-seed-${i}', 'TEST-PAGE-${i}', 'page-seed-idemp-${i}', ${courtId}, '${date}', '${start}', '${end}', 1, 600.00, 0.00, 600.00, 'CONFIRMED', 'CASH', NULL, NOW(), ${profileId})`;
  }).join(',');

  execSync(
    `docker exec -i ${CONTAINER} ${MYSQL} "INSERT INTO booking (id, referenceNumber, idempotencyKey, courtId, date, startTime, endTime, duration, subtotal, convenienceFee, total, status, paymentMethod, checkedInAt, createdAt, profileId) VALUES ${values} ON DUPLICATE KEY UPDATE status=status;"`,
    { stdio: 'ignore' }
  );
}

async function cleanupFilterBookings() {
  const { execSync } = await import('node:child_process');
  execSync(
    `docker exec -i ${CONTAINER} ${MYSQL} "DELETE FROM booking WHERE referenceNumber LIKE 'TEST-PAGE-%';"`,
    { stdio: 'ignore' }
  );
}

/** Parse the "Showing X to Y of Z results" summary into numbers. */
async function readSummary(
  page: import('@playwright/test').Page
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

test.describe('Cashier bookings filter strip', () => {
  test.beforeAll(async () => {
    await seedFilterBookings();
  });

  test.afterAll(async () => {
    await cleanupFilterBookings();
  });

  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('renders filter strip with CHANNEL, STATUS, COURT groups and an "All" pill each', async ({
    page,
  }) => {
    await page.goto('/cashier/bookings?tab=today');

    // Each group has an "All" pill active by default (no filter applied).
    // Use `first()` because every group has an "All" button.
    const allPills = page.getByRole('button', { name: /^All \d+$/ });
    const allCount = await allPills.count();
    expect(allCount).toBe(3); // CHANNEL, STATUS, COURT

    // The first "All" pill (CHANNEL group) is aria-pressed=true by default.
    await expect(allPills.first()).toHaveAttribute('aria-pressed', 'true');

    // The two CHANNEL option pills show non-zero counts
    // (seeded 30 → 15 online + 15 walk-in).
    const onlinePill = page.getByRole('button', { name: /^Online \d+$/ });
    const walkinPill = page.getByRole('button', { name: /^Walk-in \d+$/ });
    await expect(onlinePill).toBeVisible();
    await expect(walkinPill).toBeVisible();

    // The status group has pills for each BookingStatus
    await expect(page.getByRole('button', { name: /^Confirmed \d+$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Checked-in \d+$/ })).toBeVisible();

    // Court sections render at least the courts with seeded rows
    await expect(page.getByRole('button', { name: /Court 1/ }).first()).toBeVisible();
  });

  test('clicking the CHANNEL pill narrows the table and updates the URL', async ({
    page,
  }) => {
    await page.goto('/cashier/bookings?tab=today');

    const before = await readSummary(page);
    const onlinePill = page.getByRole('button', { name: /^Online \d+$/ });
    await onlinePill.click();
    await page.waitForURL(/channel=online/);

    const after = await readSummary(page);
    expect(after.total).toBeLessThan(before.total);
    expect(after.total).toBeGreaterThan(0);
    // The currently visible count should equal the new total (we're on page 1)
    expect(after.end).toBe(Math.min(after.total, 10));
  });

  test('clicking a STATUS pill narrows the table', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');

    const before = await readSummary(page);

    // The seeded data is all CONFIRMED, so the URL update should yield
    // a count <= before. We don't assert equality because the DB may
    // contain other non-CONFIRMED bookings from other suites.
    const confirmedPill = page.getByRole('button', { name: /^Confirmed \d+$/ });
    await confirmedPill.click();
    await page.waitForURL(/status=CONFIRMED/);

    const afterConfirm = await readSummary(page);
    expect(afterConfirm.total).toBeLessThanOrEqual(before.total);
    expect(afterConfirm.total).toBeGreaterThan(0);

    // Adding a second status widens the filter — total should not decrease
    // (and may grow if the second status has any matching rows). The URL
    // contains both statuses, comma-separated, in click order.
    const noShowPill = page.getByRole('button', { name: /^No-show \d+$/ });
    await noShowPill.click();
    await page.waitForURL((url) => {
      const s = url.searchParams.get('status') ?? '';
      return s.split(',').sort().join(',') === ['CONFIRMED', 'NO_SHOW'].sort().join(',');
    });

    const afterMulti = await readSummary(page);
    expect(afterMulti.total).toBeGreaterThanOrEqual(afterConfirm.total);
  });

  test('clicking a COURT pill narrows the table to that court', async ({
    page,
  }) => {
    await page.goto('/cashier/bookings?tab=today');

    const courtPill = page.getByRole('button', { name: /Court 1/ }).first();
    await courtPill.click();
    await page.waitForURL(/court=1/);

    const after = await readSummary(page);
    expect(after.total).toBeGreaterThan(0);
    expect(after.total).toBeLessThan(30);
  });

  test('clicking the "All" pill returns a group to the default state', async ({
    page,
  }) => {
    // Start with a filter already applied.
    await page.goto('/cashier/bookings?tab=today&channel=online');

    const before = await readSummary(page);

    // Click the "All" pill in the CHANNEL group (the first one).
    const allChannelPill = page.getByRole('button', { name: /^All \d+$/ }).first();
    await allChannelPill.click();
    await page.waitForURL((url) => !url.searchParams.has('channel'));

    const after = await readSummary(page);
    // Removing the channel filter widens the table to all rows.
    expect(after.total).toBeGreaterThan(before.total);
  });

  test('Clear filters removes all filter params from the URL', async ({
    page,
  }) => {
    await page.goto('/cashier/bookings?tab=today&channel=online&status=CONFIRMED&court=1');

    const clearButton = page.getByRole('button', { name: /Clear filters/ });
    await clearButton.click();

    await page.waitForURL((url) => {
      const params = url.searchParams;
      return (
        !params.has('channel') &&
        !params.has('status') &&
        !params.has('court')
      );
    });
  });

  test('switching tabs preserves the active filters', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&channel=online');

    await page.getByRole('tab', { name: 'Upcoming' }).click();
    await page.waitForURL((url) => url.searchParams.get('tab') === 'upcoming');

    // Filters should survive the tab switch
    expect(new URL(page.url()).searchParams.get('channel')).toBe('online');
  });
});
