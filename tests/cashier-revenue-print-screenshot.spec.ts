import { test } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Visual smoke for the print template. Captures both states so the
 * reviewer can see what hides vs. what appears in print mode.
 */
test('print template screenshot (screen + print media)', async ({ page }) => {
  await signInAsCashier(page);
  await page.goto('/cashier/revenue');
  await page.waitForLoadState('networkidle');

  // 1. Normal screen state — Print button visible, paper template hidden.
  await page.screenshot({
    path: 'test-results/revenue-print-screen.png',
    fullPage: true,
  });

  // 2. Print state — flip the gate and emulate print media.
  await page.evaluate(() =>
    document.body.classList.add('revenue-printing')
  );
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(200);

  await page.screenshot({
    path: 'test-results/revenue-print-paper.png',
    fullPage: true,
  });
});