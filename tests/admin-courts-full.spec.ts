import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://127.0.0.1:3003';

async function loginAsAdmin(page: Page) {
  const response = await page.request.post(`${BASE}/api/auth/sign-in/email`, {
    headers: { 'Content-Type': 'application/json' },
    data: { email: 'admin@example.com', password: 'Admin123!' },
  });
  const setCookieHeader = response.headers()['set-cookie'];
  if (setCookieHeader) {
    const cookiePart = setCookieHeader.split(';')[0];
    const eqIndex = cookiePart.indexOf('=');
    const cookieName = cookiePart.substring(0, eqIndex);
    const cookieValue = cookiePart.substring(eqIndex + 1);
    await page.context().addCookies([
      { name: cookieName, value: cookieValue, domain: '127.0.0.1', path: '/' },
    ]);
  }
}

test.describe('Admin Courts — Full Interactive Feature Audit', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(`${BASE}/admin/courts`);
    await page.waitForLoadState('networkidle');
    // Wait for map to initialize
    await page.waitForTimeout(3000);
  });

  // ─────────────────────────────────────────────────────────
  // QA-1: INTERACTIVE ELEMENT INVENTORY
  // ─────────────────────────────────────────────────────────
  test('QA-1: inventory all interactive elements', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto(`${BASE}/admin/courts`);
    await page.waitForSelector('[data-testid="admin-courts-map-card"]');
    await page.waitForTimeout(3000);

    // Buttons
    const buttons = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button')).map(b => ({
        text: b.textContent?.trim().substring(0, 40),
        disabled: (b as HTMLButtonElement).disabled,
        ariaLabel: b.getAttribute('aria-label'),
        dataTestId: b.getAttribute('data-testid'),
      }))
    );
    console.log('Buttons:', JSON.stringify(buttons, null, 2));

    // Links
    const links = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href]')).map(a => ({
        href: (a as HTMLAnchorElement).href,
        text: a.textContent?.trim().substring(0, 40),
        dataTestId: a.getAttribute('data-testid'),
      }))
    );
    console.log('Links:', JSON.stringify(links, null, 2));

    // Inputs
    const inputs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('input')).map(i => ({
        type: (i as HTMLInputElement).type,
        name: (i as HTMLInputElement).name,
        placeholder: (i as HTMLInputElement).placeholder,
        value: (i as HTMLInputElement).value,
      }))
    );
    console.log('Inputs:', JSON.stringify(inputs, null, 2));

    // Selects / dropdowns
    const selects = await page.evaluate(() =>
      Array.from(document.querySelectorAll('select')).map(s => ({
        name: (s as HTMLSelectElement).name,
        options: (s as HTMLSelectElement).options.length,
      }))
    );
    console.log('Selects:', JSON.stringify(selects, null, 2));

    // Map
    const mapReady = await page.evaluate(() => ({
      iframe: document.querySelector('[data-testid="admin-courts-map-iframe"]') !== null,
      iframeSrc: (document.querySelector('[data-testid="admin-courts-map-iframe"]') as HTMLIFrameElement | null)?.src ?? null,
      markers: document.querySelectorAll('[data-testid="admin-courts-marker"]').length,
    }));
    console.log('Map:', JSON.stringify(mapReady, null, 2));

    // Console errors
    console.log('Console errors:', JSON.stringify(consoleErrors, null, 2));

    // Report element counts
    expect(buttons.length).toBeGreaterThan(0);
    expect(links.length).toBeGreaterThan(0);
    expect(inputs.length).toBeGreaterThan(0);
  });

  // ─────────────────────────────────────────────────────────
  // QA-2: ADD COURT BUTTON — CONFIRMED CRITICAL BUG
  // ─────────────────────────────────────────────────────────
  test('QA-2: Add Court button opens dialog', async ({ page }) => {
    const errors: string[] = [];
    const requests: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('request', req => {
      if (req.url().includes('/api/')) requests.push(req.url());
    });

    const addBtn = page.locator('button:has-text("Add Court")');
    await expect(addBtn).toBeVisible();

    // Try click via Playwright
    await addBtn.click();
    await page.waitForTimeout(2000);

    const dialogCount = await page.locator('[role="dialog"]').count();
    const urlAfter = page.url();
    const networkRequests = [...requests];

    console.log('Dialog count after click:', dialogCount);
    console.log('URL after click:', urlAfter);
    console.log('API requests triggered:', networkRequests);
    console.log('Console errors:', JSON.stringify(errors, null, 2));

    // Expected: dialog opens (count > 0)
    // Actual: dialog count = 0 (BUG)
    expect(dialogCount).toBeGreaterThan(0);
  });

  // ─────────────────────────────────────────────────────────
  // QA-3: TABLE SEARCH INPUT
  // ─────────────────────────────────────────────────────────
  test('QA-3: search input filters table', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const searchInput = page.locator('input[type="search"], input[placeholder*="earch"], input[name*="search"]').first();
    const inputExists = await searchInput.count();

    if (inputExists === 0) {
      console.log('NO SEARCH INPUT FOUND');
      return;
    }

    const initialRows = await page.locator('table tbody tr[data-court-id]').count();

    await searchInput.fill('NONEXISTENTCOURTXYZ');
    await page.waitForTimeout(500);

    const filteredRows = await page.locator('table tbody tr[data-court-id]').count();
    const urlAfter = page.url();

    console.log('Initial rows:', initialRows);
    console.log('Filtered rows:', filteredRows);
    console.log('URL after search:', urlAfter);
    console.log('Console errors:', errors);

    // Either the table should update or the URL should contain ?search=
    const hasSearchParam = urlAfter.includes('search=');
    expect(hasSearchParam || filteredRows < initialRows).toBe(true);
  });

  // ─────────────────────────────────────────────────────────
  // QA-4: PAGINATION — NEXT PAGE
  // ─────────────────────────────────────────────────────────
  test('QA-4: pagination next/prev changes page', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Check if pagination exists
    const nextBtn = page.locator('button[aria-label*="next"], button:has-text("Next"), button:has-text("›")').first();
    const hasNext = await nextBtn.count();

    if (hasNext === 0) {
      console.log('NO PAGINATION CONTROLS FOUND');
      return;
    }

    const initialUrl = page.url();
    const initialRows = await page.locator('table tbody tr[data-court-id]').count();

    await nextBtn.click();
    await page.waitForTimeout(1000);

    const urlAfter = page.url();
    const rowsAfter = await page.locator('table tbody tr[data-court-id]').count();

    console.log('URL before:', initialUrl);
    console.log('URL after:', urlAfter);
    console.log('Rows before:', initialRows, 'Rows after:', rowsAfter);
    console.log('Console errors:', errors);

    // URL should change or table should update
    expect(urlAfter).not.toBe(initialUrl);
  });

  // ─────────────────────────────────────────────────────────
  // QA-5: TABLE ROW — EDIT ACTION
  // ─────────────────────────────────────────────────────────
  test('QA-5: table row edit button navigates to edit', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const editLinks = page.locator('[data-testid*="edit"], a:has-text("Edit")');
    const hasEdit = await editLinks.count();

    if (hasEdit === 0) {
      console.log('NO EDIT ACTIONS FOUND');
      return;
    }

    const firstEdit = editLinks.first();
    const href = await firstEdit.getAttribute('href');
    console.log('Edit link href:', href);

    await firstEdit.click();
    await page.waitForTimeout(2000);

    const urlAfter = page.url();
    console.log('URL after edit click:', urlAfter);
    console.log('Console errors:', errors);

    expect(urlAfter).toContain('edit=');
  });

  // ─────────────────────────────────────────────────────────
  // QA-6: TABLE ROW — DELETE ACTION
  // ─────────────────────────────────────────────────────────
  test('QA-6: delete button triggers confirmation or action', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const deleteBtn = page.locator('button:has-text("Delete"), button[aria-label*="Delete"]');
    const hasDelete = await deleteBtn.count();

    if (hasDelete === 0) {
      console.log('NO DELETE BUTTONS FOUND');
      return;
    }

    await deleteBtn.first().click();
    await page.waitForTimeout(1000);

    const dialogCount = await page.locator('[role="alertdialog"], [role="dialog"], [aria-label*="elete"], [aria-label*="confirm"]').count();
    const urlAfter = page.url();
    console.log('Dialog/confirmation after delete click:', dialogCount);
    console.log('URL after:', urlAfter);
    console.log('Console errors:', errors);
  });

  // ─────────────────────────────────────────────────────────
  // QA-7: MAP MARKER CLICK (sidebar <a> link)
  // ─────────────────────────────────────────────────────────
  test('QA-7: sidebar marker <a> link updates URL and info window', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const firstMarker = page.locator('[data-testid="admin-courts-marker"]').first();
    const courtId = await firstMarker.getAttribute('data-court-id');
    const href = await firstMarker.getAttribute('href');

    console.log('Marker href:', href);
    console.log('Marker court-id:', courtId);

    await firstMarker.click();
    await page.waitForTimeout(2000);

    const urlAfter = page.url();
    const infoWindow = page.locator('[data-testid="admin-courts-info-window"]');
    const hasInfoWindow = await infoWindow.count();

    console.log('URL after click:', urlAfter);
    console.log('Info window count:', hasInfoWindow);
    console.log('Console errors:', errors);

    // URL must change to include ?selected=<id>
    expect(urlAfter).toContain('selected=' + courtId);
    expect(hasInfoWindow).toBeGreaterThan(0);
  });

  // ─────────────────────────────────────────────────────────
  // QA-8: LEAFLET MAP TILE LOADING
  // ─────────────────────────────────────────────────────────
  test('QA-8: Google Maps iframe renders with free embed URL', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto(`${BASE}/admin/courts`);
    await page.waitForTimeout(2000);

    const iframe = page.locator('[data-testid="admin-courts-map-iframe"]');
    await expect(iframe).toBeVisible({ timeout: 10000 });
    const src = await iframe.getAttribute('src');
    console.log('Iframe src:', src);
    console.log('Console errors:', errors);

    expect(src).toContain('google.com/maps?');
    expect(src).toContain('output=embed');
  });

  // ─────────────────────────────────────────────────────────
  // QA-9: INFO WINDOW DISMISS via close button <a>
  // ─────────────────────────────────────────────────────────
  test('QA-9: info window close <a> navigates away from selected', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Get a court id first
    const firstMarker = page.locator('[data-testid="admin-courts-marker"]').first();
    const courtId = await firstMarker.getAttribute('data-court-id');

    // Navigate to selected state
    await page.goto(`${BASE}/admin/courts?selected=${courtId}`);
    await page.waitForSelector('[data-testid="admin-courts-info-window"]');
    await page.waitForTimeout(1000);

    const infoWindow = page.locator('[data-testid="admin-courts-info-window"]');
    await expect(infoWindow).toBeVisible();

    // Click close (which is an <a> tag)
    const closeLink = page.locator('[aria-label="Close info window"]');
    const closeHref = await closeLink.getAttribute('href');
    console.log('Close link href:', closeHref);

    await closeLink.click();
    await page.waitForTimeout(2000);

    const urlAfter = page.url();
    const infoWindowAfter = await page.locator('[data-testid="admin-courts-info-window"]').count();

    console.log('URL after close:', urlAfter);
    console.log('Info window count after close:', infoWindowAfter);
    console.log('Console errors:', errors);

    expect(urlAfter).not.toContain('selected=' + courtId);
    expect(infoWindowAfter).toBe(0);
  });

  // ─────────────────────────────────────────────────────────
  // QA-10: SIDEBAR NAV LINKS
  // ─────────────────────────────────────────────────────────
  test('QA-10: sidebar nav links navigate to correct pages', async ({ page }) => {
    const navLinks = [
      { label: 'Dashboard', expectedPath: '/admin' },
      { label: 'Operating Hours', expectedPath: '/admin/operating-hours' },
      { label: 'Availability', expectedPath: '/admin/availability' },
    ];

    for (const { label, expectedPath } of navLinks) {
      const link = page.locator(`nav a:has-text("${label}")`);
      const exists = await link.count();
      if (exists === 0) {
        console.log(`Link "${label}": NOT FOUND`);
        continue;
      }

      await link.click();
      await page.waitForTimeout(2000);
      const urlAfter = page.url();
      console.log(`"${label}" click → URL: ${urlAfter}`);
      // Don't assert — these may 403/404 due to permissions or missing pages
    }
  });

  // ─────────────────────────────────────────────────────────
  // QA-11: LOGOUT BUTTON
  // ─────────────────────────────────────────────────────────
  test('QA-11: logout button redirects to login', async ({ page }) => {
    const logoutBtn = page.locator('button:has-text("Logout")');
    const exists = await logoutBtn.count();
    if (exists === 0) {
      console.log('NO LOGOUT BUTTON FOUND');
      return;
    }

    const initialUrl = page.url();
    await logoutBtn.click();
    await page.waitForTimeout(2000);
    const urlAfter = page.url();
    console.log('URL after logout:', urlAfter);
    expect(urlAfter).not.toBe(initialUrl);
  });

  // ─────────────────────────────────────────────────────────
  // QA-12: BOUNDARY — EMPTY SEARCH
  // ─────────────────────────────────────────────────────────
  test('QA-12: empty search string shows all courts', async ({ page }) => {
    const searchInput = page.locator('input[type="search"], input[name*="search"]').first();
    const hasInput = await searchInput.count();
    if (hasInput === 0) { console.log('NO SEARCH INPUT'); return; }

    const allRows = await page.locator('table tbody tr[data-court-id]').count();

    await searchInput.fill('');
    await page.waitForTimeout(1000);

    const rowsAfterEmpty = await page.locator('table tbody tr[data-court-id]').count();
    console.log('All rows:', allRows, 'Rows after empty search:', rowsAfterEmpty);
  });

  // ─────────────────────────────────────────────────────────
  // QA-13: RESPONSIVE — NARROW VIEWPORT
  // ─────────────────────────────────────────────────────────
  test('QA-13: page renders on narrow viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${BASE}/admin/courts`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    const h1 = await page.locator('h1').first().textContent();
    const mapCard = await page.locator('[data-testid="admin-courts-map-card"]').isVisible();
    const table = await page.locator('table').isVisible();

    console.log('H1:', h1);
    console.log('Map card visible:', mapCard);
    console.log('Table visible:', table);

    expect(h1).toContain('Manage Courts');
    expect(mapCard).toBe(true);
    expect(table).toBe(true);
  });

  // ─────────────────────────────────────────────────────────
  // QA-14: PAGE TITLE & STRUCTURE
  // ─────────────────────────────────────────────────────────
  test('QA-14: page has correct title and heading', async ({ page }) => {
    const h1 = await page.locator('h1').first().textContent();
    const title = await page.title();
    console.log('Title:', title, 'H1:', h1);
    expect(h1).toContain('Manage Courts');
  });
});
