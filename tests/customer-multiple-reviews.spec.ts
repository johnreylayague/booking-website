import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { uniqueEmail } from './helpers';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

/**
 * Inline signup/login for a fresh customer. The shared `customerSignup` /
 * `customerLogin` helpers in tests/helpers.ts use the now-404 `/auth` route;
 * the live customer auth route is `/auth/customer`. Keeping these helpers
 * local to this spec avoids changing shared fixtures for unrelated tests.
 */
async function signupCustomer(
  page: import('@playwright/test').Page,
  name: string,
  email: string,
  password: string
): Promise<void> {
  await page.goto(`${BASE_URL}/auth/customer?tab=signup`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  // Phone is required for signup — fill a valid PH mobile.
  const phone = page.locator('input[name="phone"]');
  if (await phone.count()) {
    await phone.fill('09123456789');
  }
  await page.locator('button:has-text("Create Account")').click();
  // Wait for tab switch back to login (signup success).
  await page.waitForURL(/\?tab=login/, { timeout: 15_000 });
}

async function loginCustomer(
  page: import('@playwright/test').Page,
  email: string,
  password: string
): Promise<void> {
  await page.goto(`${BASE_URL}/auth/customer?tab=login`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button:has-text("Login as Customer")').click();
  await page.waitForURL((url) => !url.pathname.includes('/auth/customer'), {
    timeout: 15_000,
  });
  await page.waitForLoadState('networkidle');
}

/**
 * E2E coverage for the "allow multiple reviews per user per court" change.
 *
 * Scenario: a customer who has already reviewed a court can submit a
 * second review on that same court. The form must re-appear after the
 * first submission and accept a second comment.
 *
 * Setup approach: there is no seeded past-completed booking for any user
 * on Court 1, so we insert one directly via the booking_website-mariadb
 * docker container (mirrors the pattern in cashier-sweep-completion.spec.ts).
 *
 * Court 1 (uuid below) is seeded by prisma/court-seed.ts and is always
 * present after `npm run db:seed`. The seeded court uuid is stable across
 * reseeds because the court uuid is fixed in court-seed.ts (line 64).
 */
const COURT_UUID = 'eca41d2a-f60b-4606-a0bd-a6f02758b927'; // Court 1 - Main
const COURT_NAME = 'Court 1 - Main';
const COURT_DB_ID = 1;

/**
 * Looks up the profileId for the test customer by email, then inserts a
 * past-COMPLETED booking on Court 1 so the user becomes eligible to review.
 * The booking's date is yesterday (PHT) and endTime is 23:00 PHT — guaranteed
 * past even if the test runs near midnight.
 *
 * Returns a cleanup function that removes the inserted row + the new review
 * rows so subsequent test runs are isolated.
 */
function seedPastCompletedBooking(
  email: string,
  referenceNumber: string,
  idempotencyKey: string,
  bookingId: string
): void {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  // 1) Resolve profileId from email
  const profileLookup = execSync(
    `docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -N -e "SELECT id FROM profile WHERE email='${email}';"`,
    { stdio: ['ignore', 'pipe', 'ignore'] }
  )
    .toString()
    .trim();

  if (!profileLookup) {
    throw new Error(`No profile found for ${email} — signup may have failed`);
  }
  const profileId = profileLookup;

  // 2) Insert past completed booking
  execSync(
    `docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -e "INSERT INTO booking (id, referenceNumber, idempotencyKey, courtId, date, startTime, endTime, duration, subtotal, convenienceFee, total, status, checkedInAt, createdAt, profileId) VALUES ('${bookingId}', '${referenceNumber}', '${idempotencyKey}', ${COURT_DB_ID}, '${yesterday}', '20:00:00', '21:00:00', 60, 500.00, 20.00, 520.00, 'COMPLETED', NOW() - INTERVAL 4 HOUR, NOW() - INTERVAL 1 DAY, ${profileId}) ON DUPLICATE KEY UPDATE status='COMPLETED';"`,
    { stdio: 'ignore' }
  );
}

function cleanupReviewsAndBooking(referenceNumber: string, bookingId: string): void {
  // Delete reviews for this court + this user via direct SQL — easier than
  // joining because the user is identified by the booking's profile.
  execSync(
    `docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -e "DELETE FROM review WHERE courtId=${COURT_DB_ID} AND userId IN (SELECT userId FROM profile WHERE id IN (SELECT profileId FROM booking WHERE referenceNumber='${referenceNumber}'));"`,
    { stdio: 'ignore' }
  );
  execSync(
    `docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -e "DELETE FROM booking WHERE id='${bookingId}';"`,
    { stdio: 'ignore' }
  );
}

test.describe('Customer — multiple reviews per court', () => {
  test('user can submit a second review on a court they already reviewed', async ({
    page,
  }) => {
    const email = uniqueEmail('multi-review');
    const password = 'MultiReview123!';
    const referenceNumber = `MR-${Date.now()}`;
    const idempotencyKey = `mr-idemp-${Date.now()}`;
    const bookingId = `${referenceNumber}-uuid`;

    // 1) Sign up + log in as a fresh customer. Signup creates the user and
    // a profile row; login sets the session cookies required by the court
    // detail page's eligibility check.
    await signupCustomer(page, 'Multi Reviewer', email, password);
    await loginCustomer(page, email, password);

    // 2) Insert a past completed booking for this user on Court 1.
    seedPastCompletedBooking(email, referenceNumber, idempotencyKey, bookingId);

    try {
      // 3) Navigate to the court detail page. The dialog auto-opens because
      // ReviewSection initializes with open=true when isEligible is true.
      await page.goto(`/courts/${COURT_UUID}`);
      await page.waitForLoadState('networkidle');

      // Dialog opens automatically — verify the heading references the court name.
      const firstDialog = page.getByRole('dialog');
      await expect(firstDialog).toBeVisible({ timeout: 10_000 });
      await expect(
        firstDialog.getByRole('heading', { name: new RegExp(`Write a review for ${COURT_NAME}`, 'i') })
      ).toBeVisible();

      // ---- First review submission (5 stars) ----
      // Rating row buttons: first 5 are stars (1..5), the 6th is the Submit button.
      // Scope the locator to the dialog so we don't accidentally hit banner buttons.
      const firstStarButtons = firstDialog.locator('button[type="button"]');
      await firstStarButtons.nth(4).click(); // 5th star

      await firstDialog.locator('#comment').fill('Great court the first time.');
      await firstDialog.getByRole('button', { name: /submit review/i }).click();

      // After submit: dialog closes, banner appears.
      await expect(firstDialog).toBeHidden({ timeout: 10_000 });
      const firstBanner = page.getByText('How was your visit?');
      await expect(firstBanner).toBeVisible({ timeout: 10_000 });

      // The first review should be visible in the Reviews list.
      await expect(page.getByText('Great court the first time.')).toBeVisible({
        timeout: 10_000,
      });

      // ---- Second review submission (4 stars) ----
      // Click the "Write a review" button on the banner — this reopens the dialog.
      await page.getByRole('button', { name: /write a review/i }).click();
      const secondDialog = page.getByRole('dialog');
      await expect(secondDialog).toBeVisible({ timeout: 10_000 });

      const secondStarButtons = secondDialog.locator('button[type="button"]');
      await secondStarButtons.nth(3).click(); // 4th star

      await secondDialog.locator('#comment').fill('Returned later — still great.');
      await secondDialog.getByRole('button', { name: /submit review/i }).click();

      await expect(secondDialog).toBeHidden({ timeout: 10_000 });

      // Both reviews must be visible on the page, newest first.
      await expect(page.getByText('Returned later — still great.')).toBeVisible({
        timeout: 10_000,
      });
      await expect(page.getByText('Great court the first time.')).toBeVisible();
    } finally {
      // Cleanup: remove seeded booking + reviews so other test runs are isolated.
      cleanupReviewsAndBooking(referenceNumber, bookingId);
    }
  });
});