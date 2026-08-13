// Quick diagnostic test to check slot rendering on court page
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Navigate to court 3 page
  await page.goto('http://localhost:3000/courts/3c31fb7b-6708-448d-aa86-adb35c91b8a0');

  // Wait for the page to load
  await page.waitForLoadState('networkidle');

  // Click on Aug 13 in the calendar
  const calendarCell = page.locator('button[aria-label*="August 13"], button[aria-label*="Aug 13"], button:has-text("13")').first();
  await calendarCell.click();
  await page.waitForTimeout(2000);

  // Get all slot buttons
  const slots = await page.locator('button:has-text(":00")').all();
  console.log('Found', slots.length, 'slot buttons');

  for (const slot of slots) {
    const text = await slot.textContent();
    const isDisabled = await slot.isDisabled();
    console.log('Slot:', text?.trim(), '| Disabled:', isDisabled);
  }

  await browser.close();
})();
