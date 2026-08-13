const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  await page.goto('http://localhost:3000/courts/3c31fb7b-6708-448d-aa86-adb35c91b8a0');
  await page.waitForLoadState('networkidle');

  // Click Aug 13 in calendar
  const cells = await page.locator('.rdp-button').all();
  for (const cell of cells) {
    const label = await cell.getAttribute('aria-label') || '';
    if (label.includes('August 13') || label.includes('Aug 13')) {
      await cell.click();
      break;
    }
  }
  await page.waitForTimeout(2000);

  // Get all buttons with :00 pattern inside the slot grid
  const allButtons = await page.locator('button').all();
  let count = 0;
  for (const btn of allButtons) {
    const text = (await btn.textContent()) || '';
    if (/^\d{2}:\d{2}$/.test(text.trim())) {
      const isDisabled = await btn.isDisabled();
      console.log(`Slot ${text.trim()}: disabled=${isDisabled}`);
      count++;
    }
  }
  console.log(`Total slot buttons: ${count}`);

  await browser.close();
})();
