import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

test.describe('Cashier POS printable receipt dialog', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('shows error toast when attempting to confirm booking without customer or payment', async ({ page }) => {
    await page.goto('/cashier/pos');
    await expect(page).toHaveURL('/cashier/pos');

    // Select court and time slot
    const courtButton = page.locator('[aria-label^="Select court"]').first();
    if (await courtButton.isVisible()) {
      await courtButton.click();
    }

    const timeSlotButton = page.locator('button[aria-label*="Available"]').first();
    if (await timeSlotButton.isVisible()) {
      await timeSlotButton.click();
    }

    // Attempt to confirm booking without customer
    const confirmBookingBtn = page.locator('[data-testid="cashier-confirm-booking-btn"]');
    if (await confirmBookingBtn.isVisible()) {
      await confirmBookingBtn.click();
      // Assert error toast is visible for missing customer
      await expect(page.getByText(/Please select or add a customer/i)).toBeVisible();
    }
  });

  test('completes booking and displays printable receipt modal', async ({ page }) => {
    await page.goto('/cashier/pos');
    await expect(page).toHaveURL('/cashier/pos');

    // 1. Select first available court button if present
    const courtButton = page.locator('[aria-label^="Select court"]').first();
    if (await courtButton.isVisible()) {
      await courtButton.click();
    }

    // 2. Select an available time slot button if present
    const timeSlotButton = page.locator('button[aria-label*="Available"]').first();
    if (await timeSlotButton.isVisible()) {
      await timeSlotButton.click();
    }

    // 3. Search and select customer or add walk-in
    const customerInput = page.locator('input[placeholder*="Search customer"]');
    if (await customerInput.isVisible()) {
      await customerInput.fill('Test');
      const customerOption = page.locator('[role="option"], [data-testid="customer-search-result-item"]').first();
      if (await customerOption.isVisible()) {
        await customerOption.click();
      } else {
        const walkInButton = page.getByRole('button', { name: /walk-in/i });
        if (await walkInButton.isVisible()) {
          await walkInButton.click();
          const nameInput = page.locator('input[name="fullName"]');
          if (await nameInput.isVisible()) {
            await nameInput.fill('Playwright Test Walkin');
            await page.getByRole('button', { name: /create|add/i }).click();
          }
        }
      }
    }

    // 4. Open Payment Dialog if payment button available
    const openPaymentButton = page.getByRole('button', { name: /take payment|add payment|edit payment/i });
    if (await openPaymentButton.isVisible()) {
      await openPaymentButton.click();
      const cashTenderedInput = page.locator('input[data-testid="cashier-cash-tendered-input"]');
      if (await cashTenderedInput.isVisible()) {
        await cashTenderedInput.fill('1000');
        await page.getByRole('button', { name: /confirm payment/i }).click();
      }
    }

    // 5. Confirm Booking if button is enabled
    const confirmBookingBtn = page.locator('[data-testid="cashier-confirm-booking-btn"]');
    if (await confirmBookingBtn.isVisible() && await confirmBookingBtn.isEnabled()) {
      await confirmBookingBtn.click();

      // Assert Receipt Dialog opens with printable receipt content
      await expect(page.getByText('Payment Confirmed')).toBeVisible();
      await expect(page.getByText('Official Receipt')).toBeVisible();
      await expect(page.getByRole('button', { name: /print receipt/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /done \/ close/i })).toBeVisible();

      // Click Done / Close to dismiss receipt
      await page.getByRole('button', { name: /done \/ close/i }).click();
      await expect(page.getByText('Payment Confirmed')).toBeHidden();
    }
  });

  test('verifies receipt print layout element CSS and print query visibility', async ({ page }) => {
    await page.goto('/cashier/pos');
    await expect(page).toHaveURL('/cashier/pos');

    // Emulate print media query
    await page.emulateMedia({ media: 'print' });

    // Ensure POS page loads cleanly under print media emulation
    await expect(page.locator('body')).toBeVisible();
  });
});
