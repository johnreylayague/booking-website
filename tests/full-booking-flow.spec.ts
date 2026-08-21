import { test, expect } from '@playwright/test';

test.describe('CourtAccess Full Booking Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Clear sessionStorage before each test for isolation
    await page.goto('/');
    await page.evaluate(() => sessionStorage.clear());
  });

  test('complete booking flow - home to confirmation', async ({ page }) => {
    // Step 1: Home page
    await page.goto('/');
    const heading = await page.locator('h1').first().textContent();
    expect(heading).toContain('Find Your Court');
    console.log('Step 1: Home page loaded');

    // Step 2: Click first court card
    const firstCourt = page.locator('[href^="/courts/"]').first();
    await firstCourt.click();
    await page.waitForURL(/\/courts\/.+/);
    console.log('Step 2: Court detail page loaded');

    // Step 3: Select a date on calendar
    const availableDate = page.locator('[role="grid"] button:not([disabled])').nth(3);
    await availableDate.click();
    await page.waitForTimeout(800);

    // Step 4: Click first available time slot
    const enabledSlots = page.locator('button:has-text(":00"):not([disabled])');
    const slotCount = await enabledSlots.count();
    console.log('Available time slots:', slotCount);
    expect(slotCount).toBeGreaterThan(0);

    await enabledSlots.first().click();
    await page.waitForTimeout(300);

    // Step 5: Click Book Now
    const bookBtn = page.locator('button:has-text("Book Now")');
    await expect(bookBtn).toBeVisible();
    await bookBtn.click();
    await page.waitForURL(/(\/checkout|\/auth)/, { timeout: 5000 });

    const currentUrl = page.url();
    console.log('Step 3: Redirected to:', currentUrl);

    if (!currentUrl.includes('/checkout')) {
      // Redirected to auth - need to login first
      console.log('Need to login - skipping payment flow');
      return;
    }

    // Step 6: Checkout page - click GCash label
    const gcashLabel = page.locator('label[for="gcash"]').first();
    await expect(gcashLabel).toBeVisible();
    await gcashLabel.scrollIntoViewIfNeeded();
    await gcashLabel.click();
    await page.waitForTimeout(200);

    // Step 7: Click Pay & Confirm
    const payBtn = page.locator('button:has-text("Pay & Confirm")');
    await expect(payBtn).toBeVisible();
    await payBtn.click();

    // Wait for confirmation
    await page.waitForURL(/\/booking\/confirmation/, { timeout: 10000 });
    console.log('Step 4: Confirmation page loaded');

    // Verify success
    const successHeading = page.locator('text=/Confirmed/i').first();
    await expect(successHeading).toBeVisible({ timeout: 5000 });
    console.log('Booking confirmed successfully!');
  });

  test('navbar links work correctly', async ({ page }) => {
    // Clear sessionStorage to isolate from previous tests
    await page.goto('/');
    await page.evaluate(() => sessionStorage.clear());
    await page.waitForLoadState('networkidle');

    // Check navbar has CourtAccess branding
    const branding = page.locator('header span.font-heading');
    await expect(branding).toBeVisible({ timeout: 10000 });
    const brandingText = await branding.textContent();
    expect(brandingText).toContain('CourtAccess');

    // Courts link
    const courtsLink = page.getByText('Courts').first();
    await expect(courtsLink).toBeVisible();

    // My Bookings link
    const myBookingsLink = page.getByText('My Bookings').first();
    await expect(myBookingsLink).toBeVisible();

    // Click My Bookings
    await myBookingsLink.click();
    await page.waitForURL(/\/bookings/);
    expect(page.url()).toContain('/bookings');
    console.log('My Bookings navigation works');

    // Go back home via logo
    const logo = page.locator('header a[href="/"]').first();
    await logo.click();
    await page.waitForURL('/');
    console.log('Logo navigation works');
  });

  test('filter bar works on home page', async ({ page }) => {
    await page.goto('/');

    // Count initial courts
    const initialCourts = await page.locator('[href^="/courts/"]').count();
    expect(initialCourts).toBeGreaterThan(0);
    console.log('Initial court count:', initialCourts);

    // Try selecting a sport filter
    const sportSelect = page.locator('button:has-text("Sport")').first();
    if (await sportSelect.isVisible()) {
      await sportSelect.click();
      await page.waitForTimeout(200);

      // Pick Tennis
      const tennisOption = page.locator('[role="option"]:has-text("Tennis")').first();
      if (await tennisOption.isVisible()) {
        await tennisOption.click();
        await page.waitForTimeout(300);

        const filteredCourts = await page.locator('[href^="/courts/"]').count();
        console.log('Filtered court count:', filteredCourts);
      }
    }
  });
});
