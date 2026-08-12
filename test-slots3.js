const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('http://localhost:3000/courts/3c31fb7b-6708-448d-aa86-adb35c91b8a0');
  await page.waitForLoadState('networkidle');

  // Get the full page text
  const bodyText = await page.locator('body').innerText();
  const lines = bodyText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  console.log('Page content (first 50 lines):');
  lines.slice(0, 50).forEach(l => console.log(' ', l));

  // Try to find slot grid
  const gridButtons = await page.locator('[class*="grid"] button').all();
  console.log('\nGrid buttons count:', gridButtons.length);
  for (const btn of gridButtons.slice(0, 20)) {
    const text = (await btn.textContent()) || '';
    const isDisabled = await btn.isDisabled();
    if (text.trim()) console.log('  Grid btn:', text.trim(), '| disabled:', isDisabled);
  }

  await browser.close();
})();
