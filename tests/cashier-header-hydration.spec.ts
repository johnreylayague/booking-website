import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Guards the hydration fix in cashier-header.tsx.
 *
 * The browser context is deliberately set to en-GB / America/New_York:
 * a locale AND timezone that both differ from the server's. Before the
 * fix, the date badge rendered "Aug 14" on the server and "14 Aug" in
 * the browser, and React logged a hydration error.
 */
test.use({ locale: 'en-GB', timezoneId: 'America/New_York' });

test.describe('Cashier header hydration', () => {
  test('renders with no hydration mismatch', async ({ page }) => {
    const hydrationErrors: string[] = [];
    page.on('console', (msg) => {
      const text = msg.text();
      if (
        msg.type() === 'error' &&
        (text.includes('Hydration failed') ||
          text.includes("server rendered text didn't match") ||
          text.includes('did not match'))
      ) {
        hydrationErrors.push(text);
      }
    });

    await signInAsCashier(page);
    await page.goto('/cashier/pos');
    await expect(page.getByTestId('cashier-header')).toBeVisible();

    // Give React time to hydrate and report any mismatch.
    await page.waitForLoadState('networkidle');

    expect(hydrationErrors).toEqual([]);
  });

  test('shows the venue date in a fixed format regardless of browser locale', async ({
    page,
  }) => {
    await signInAsCashier(page);
    await page.goto('/cashier/pos');

    const badge = page.getByTestId('cashier-today-date');
    await expect(badge).toBeVisible();

    // en-PH short format: "Thu, 13 Aug 2026" — abbreviated month (3 letters),
    // matching what the server already renders. An en-GB browser left to its
    // own devices would produce "Thu, 13 Aug 2026" (same output since we pin
    // the formatter) — but the key is server and client now agree.
    await expect(badge).toHaveText(/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4}$/);
  });

  test('shows the venue clock once mounted', async ({ page }) => {
    await signInAsCashier(page);
    await page.goto('/cashier/pos');

    const clock = page.getByTestId('cashier-now-clock');
    await expect(clock).toBeVisible();
    await expect(clock).toHaveText(/^\d{2}:\d{2}$/);
  });
});
