import { test, expect, type Page } from '@playwright/test';
import { captureConsoleErrors, uniqueEmail } from './helpers';

/**
 * Cashier booking flow — public `/booking` terminal.
 *
 * Spec: docs/superpowers/specs/2026-08-10-court-booking-cashier-design.md §7.
 * Selectors: spec §5.9 data-testid namespace.
 *
 * The cashier page is public. There is NO login step.
 * Court availability is computed from today's snapshot (UTC hours, day-of-week).
 */

const BOOKING_URL = 'http://localhost:3000/booking';

// Court operating hours seed: Mon-Sat 06:00-22:00 UTC, Sun closed.
// (prisma/court-seed.ts:62-70). Tests target hours 8-10 because:
//   - they are well inside operating hours
//   - they avoid the early-morning UTC boundary that varies with timezone
//   - they are far enough into the day to survive tests run in the early evening
const PICK_HOURS = [8, 9, 10] as const;
const GCASH_REFERENCE = 'REF-CASHIER-001';
const WALKIN_NAME = 'Cashier Test Walkin';
const WALKIN_PHONE = '+639170000123';
const CASH_TENDERED = '1000';

// The cashier DTO filters courts by `closed: false` for today's day-of-week.
// The seed closes every court on Sunday (dayOfWeek=0, closed:true), so the
// cashier dashboard renders zero courts and no booking flow can be exercised.
// Skip the suite on Sunday to keep CI green; this is a data-state limitation,
// not a product defect.
test.beforeAll(({ browserName }) => {
  const today = new Date();
  test.skip(
    today.getUTCDay() === 0,
    `Cashier dashboard has no available courts on Sunday (UTC day-of-week=0). ` +
      `Re-run on a weekday to exercise the booking flow. (browser=${browserName})`,
  );
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Sign up a fresh customer and let the auth-actions createProfile flow run.
 * We use a unique fullName per test run so the customer-search modal can
 * reliably find this profile via the `Profile.fullName` contains query.
 */
async function signupFreshCustomer(
  page: Page,
  fullName: string,
): Promise<{ email: string; password: string }> {
  const email = uniqueEmail('cashier');
  const password = 'Cashier123!';
  await page.goto('http://localhost:3000/auth/customer?tab=signup');
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="name"]').fill(fullName);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button:has-text("Create Account")').click();
  await page.waitForURL(/\?tab=login/, { timeout: 15_000 });
  return { email, password };
}

/**
 * Open `/booking`, wait for the cashier dashboard chrome to mount, and return
 * the page object. Tests run from this stable starting point.
 */
async function openBooking(page: Page): Promise<void> {
  await page.goto(BOOKING_URL);
  await expect(page.getByTestId('cashier-header')).toBeVisible();
  await expect(page.getByTestId('cashier-checkout-card')).toBeVisible();
}

/**
 * Click the first court whose status badge is "available". Returns the
 * court uuid so callers can compose further testids.
 */
async function pickFirstAvailableCourt(page: Page): Promise<string> {
  const availableBadges = page.locator('[data-testid="cashier-court-status-available"]');
  await expect(availableBadges.first()).toBeVisible({ timeout: 10_000 });
  const count = await availableBadges.count();
  expect(count).toBeGreaterThan(0);

  // Walk up from the badge to the court card via :has() and read its testid.
  const card = page
    .locator('[data-testid^="cashier-court-card-"]:has([data-testid="cashier-court-status-available"])')
    .first();
  const testid = await card.getAttribute('data-testid');
  expect(testid).toMatch(/^cashier-court-card-.+/);
  await card.click();
  // The hour-slot picker now renders.
  return testid!.replace('cashier-court-card-', '');
}

/**
 * Click N consecutive hour slots starting at the given hour. Each slot's
 * testid is `cashier-hour-slot-<courtUuid>-<hour>`.
 */
async function pickHours(page: Page, courtUuid: string, hours: readonly number[]): Promise<void> {
  for (const h of hours) {
    const slot = page.getByTestId(`cashier-hour-slot-${courtUuid}-${h}`);
    await expect(slot).toBeEnabled({ timeout: 5_000 });
    await slot.click();
  }
  // Inline summary renders once at least one hour is selected.
  await expect(page.getByTestId('cashier-inline-summary')).toBeVisible();
}

/**
 * Open the customer dialog, type a query, click the first result. Asserts
 * the dialog closes and the checkout card switches to filled state.
 */
async function selectRegisteredCustomer(page: Page, query: string): Promise<void> {
  await page.getByTestId('cashier-customer-cta').click();
  await expect(page.getByRole('dialog', { name: 'Search Customer' })).toBeVisible();
  await page.getByTestId('cashier-customer-search-input').fill(query);
  // Wait for debounced search to populate CommandGroup items.
  // The CommandItem role is `option`.
  const firstOption = page.getByRole('option').first();
  await expect(firstOption).toBeVisible({ timeout: 5_000 });
  await firstOption.click();
  await expect(page.getByRole('dialog', { name: 'Search Customer' })).toBeHidden();
}

/**
 * Open the walk-in dialog from inside the customer search dialog, fill the
 * form, submit, and assert the dialog closes + checkout card shows filled state.
 */
async function addWalkInCustomer(
  page: Page,
  fullName: string,
  phone: string,
): Promise<void> {
  await page.getByTestId('cashier-customer-cta').click();
  await expect(page.getByRole('dialog', { name: 'Search Customer' })).toBeVisible();
  await page.getByTestId('cashier-add-walk-in-btn').click();
  await expect(page.getByRole('dialog', { name: 'Add Walk-in Customer' })).toBeVisible();
  await page.getByTestId('cashier-walk-in-fullname-input').fill(fullName);
  await page.getByTestId('cashier-walk-in-phone-input').fill(phone);
  await page.getByRole('button', { name: 'Create Customer' }).click();
  await expect(page.getByRole('dialog', { name: 'Add Walk-in Customer' })).toBeHidden();
}

/**
 * Open the payment dialog and submit a Cash tendered amount. Asserts the
 * dialog closes and the checkout card shows the payment filled state.
 */
async function payWithCash(page: Page, tendered: string): Promise<void> {
  await page.getByTestId('cashier-payment-cta').click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeVisible();
  // Default method is CASH; no need to click.
  await page.getByTestId('cashier-cash-tendered-input').fill(tendered);
  // Confirm Payment submits and closes the dialog.
  await page.getByRole('button', { name: 'Confirm Payment' }).click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeHidden();
}

/**
 * Open the payment dialog and submit a GCash payment with a reference.
 */
async function payWithGCash(page: Page, reference: string): Promise<void> {
  await page.getByTestId('cashier-payment-cta').click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeVisible();
  await page.getByTestId('cashier-payment-method-GCASH').click();
  await page.getByTestId('cashier-payment-reference-input').fill(reference);
  await page.getByRole('button', { name: 'Confirm Payment' }).click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeHidden();
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe('Cashier booking flow', () => {
  test.beforeEach(async ({ page }) => {
    await openBooking(page);
  });

  // ─── Case 1: happy path — registered user, GCash ────────────────────────────

  test('case 1: happy path — registered user, GCash', async ({ page }) => {
    const errors = captureConsoleErrors(page);

    // Sign up a fresh customer so the search has a deterministic Profile hit.
    const fullName = `Cashier HP1 ${Date.now()}`;
    await signupFreshCustomer(page, fullName);

    // Re-open the cashier dashboard now that the Profile row exists.
    await openBooking(page);

    const courtUuid = await pickFirstAvailableCourt(page);
    await pickHours(page, courtUuid, PICK_HOURS);
    await selectRegisteredCustomer(page, fullName);
    await payWithGCash(page, GCASH_REFERENCE);

    // Confirm Booking button is now enabled.
    const confirm = page.getByTestId('cashier-confirm-booking-btn');
    await expect(confirm).toBeEnabled();

    // Submit and assert success toast with a reference number pattern.
    await confirm.click();
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: /Booking .+ confirmed/i });
    await expect(toast).toBeVisible({ timeout: 10_000 });

    // After success, the wizard resets: inline summary gone, court picker
    // still visible (next cashier can start a new booking immediately).
    await expect(page.getByTestId('cashier-inline-summary')).toBeHidden();

    // Console clean — captureConsoleErrors reports nothing.
    expect(errors()).toEqual([]);
  });

  // ─── Case 2: happy path — walk-in, Cash with change ────────────────────────

  test('case 2: happy path — walk-in, Cash with change', async ({ page }) => {
    const errors = captureConsoleErrors(page);

    const courtUuid = await pickFirstAvailableCourt(page);
    await pickHours(page, courtUuid, PICK_HOURS);
    await addWalkInCustomer(page, WALKIN_NAME, WALKIN_PHONE);
    await payWithCash(page, CASH_TENDERED);

    // Confirm Booking is enabled.
    const confirm = page.getByTestId('cashier-confirm-booking-btn');
    await expect(confirm).toBeEnabled();

    await confirm.click();
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: /Booking .+ confirmed/i });
    await expect(toast).toBeVisible({ timeout: 10_000 });

    await expect(page.getByTestId('cashier-inline-summary')).toBeHidden();

    // Console clean.
    expect(errors()).toEqual([]);
  });
});
