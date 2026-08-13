import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Seed and cleanup helper for sweep completion regression test.
 * Seeds two rows with today's PHT date and endTime in the past (08:00–09:00 slot):
 *   - TEST-SWEEP-CONFIRMED  → CONFIRMED  (should become No Show after sweep)
 *   - TEST-SWEEP-CHECKEDIN  → CHECKED_IN with checkedInAt set (should become Completed after sweep)
 *
 * Uses profileId=34 and courtId=1 (derived from existing rows).
 *
 * Note: 08:00-09:00 is used because the 09:00-10:00 slot hasn't expired
 * until 10:00 PHT. At ~09:17 PHT, the 08:00-09:00 slot IS expired.
 */
async function seedSweepBookings() {
  const { execSync } = await import('node:child_process');
  const phtDate = new Date(Date.now() + 8 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  // Insert CONFIRMED row
  execSync(
    `docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -e "INSERT INTO booking (id, referenceNumber, idempotencyKey, courtId, date, startTime, endTime, duration, subtotal, convenienceFee, total, status, checkedInAt, createdAt, profileId) VALUES ('sweep-confirmed-uuid', 'TEST-SWEEP-CONFIRMED', 'sweep-confirmed-idemp', 1, '${phtDate}', '08:00:00', '09:00:00', 60, 600.00, 20.00, 620.00, 'CONFIRMED', NULL, NOW(), 34) ON DUPLICATE KEY UPDATE status=status;"`,
    { stdio: 'ignore' }
  );

  // Insert CHECKED_IN row
  execSync(
    `docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -e "INSERT INTO booking (id, referenceNumber, idempotencyKey, courtId, date, startTime, endTime, duration, subtotal, convenienceFee, total, status, checkedInAt, createdAt, profileId) VALUES ('sweep-checkedin-uuid', 'TEST-SWEEP-CHECKEDIN', 'sweep-checkedin-idemp', 1, '${phtDate}', '08:00:00', '09:00:00', 60, 600.00, 20.00, 620.00, 'CHECKED_IN', NOW() - INTERVAL 30 MINUTE, NOW(), 34) ON DUPLICATE KEY UPDATE status=status;"`,
    { stdio: 'ignore' }
  );
}

async function cleanupSweepBookings() {
  const { execSync } = await import('node:child_process');
  execSync(
    `docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -e "DELETE FROM booking WHERE referenceNumber IN ('TEST-SWEEP-CONFIRMED','TEST-SWEEP-CHECKEDIN');"`,
    { stdio: 'ignore' }
  );
}

test.describe('Cashier sweep: CHECKED_IN → COMPLETED', () => {
  test.beforeEach(async () => {
    await seedSweepBookings();
  });

  test.afterEach(async () => {
    await cleanupSweepBookings();
  });

  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('CONFIRMED past-endTime row shows No Show; CHECKED_IN past-endTime row shows Completed', async ({
    page,
  }) => {
    // pageSize=100 pins all of today's rows onto one page. Without it, the
    // default page size of 10 pushes these 08:00 seeds past the page-1
    // boundary once /cashier/bookings paginates.
    await page.goto('/cashier/bookings?tab=today&pageSize=100');

    const confirmedRow = page.locator('tbody tr', { hasText: 'TEST-SWEEP-CONFIRMED' });
    const checkedInRow = page.locator('tbody tr', { hasText: 'TEST-SWEEP-CHECKEDIN' });

    // CONFIRMED row should be marked No Show (sweep correctly handles this case)
    await expect(confirmedRow).toContainText('No Show', { timeout: 5000 });

    // CHECKED_IN row should be marked Completed — THIS WILL FAIL with current sweep logic
    // because the sweep currently writes CHECKED_IN past-endAt → NO_SHOW instead of COMPLETED
    await expect(checkedInRow).toContainText('Completed', { timeout: 5000 });

    // The time-remaining cell on the COMPLETED row should show "—" (no countdown)
    const completedRow = page.locator('tbody tr', { hasText: 'TEST-SWEEP-CHECKEDIN' });
    await expect(completedRow).toContainText('—');
  });
});
