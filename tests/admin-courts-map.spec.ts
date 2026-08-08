import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://127.0.0.1:3003';

async function loginAsAdmin(page: Page) {
  const response = await page.request.post(`${BASE}/api/auth/sign-in/email`, {
    headers: { 'Content-Type': 'application/json' },
    data: { email: 'admin@example.com', password: 'Admin123!' },
  });

  if (!response.ok()) {
    throw new Error(`Login failed: ${response.status()} ${await response.text()}`);
  }

  const setCookieHeader = response.headers()['set-cookie'];
  if (setCookieHeader) {
    const cookiePart = setCookieHeader.split(';')[0];
    const eqIndex = cookiePart.indexOf('=');
    const cookieName = cookiePart.substring(0, eqIndex);
    const cookieValue = cookiePart.substring(eqIndex + 1);
    await page.context().addCookies([
      {
        name: cookieName,
        value: cookieValue,
        domain: '127.0.0.1',
        path: '/',
      },
    ]);
  }
}

test.describe('Admin Courts Map', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(`${BASE}/admin/courts`);
    await page.waitForSelector('[data-testid="admin-courts-map-card"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('renders one marker per visible paginated row', async ({ page }) => {
    const rowCount = await page.locator('table tbody tr[data-court-id]').count();
    const markerCount = await page.locator('[data-testid="admin-courts-marker"]').count();
    expect(markerCount).toBe(rowCount);
    expect(rowCount).toBeGreaterThan(0);
  });

  test('navigating with ?selected=<id> shows info window with court name and edit link', async ({
    page,
  }) => {
    // Get a court ID from the sidebar markers
    const firstMarker = page.locator('[data-testid="admin-courts-marker"]').first();
    const courtId = await firstMarker.getAttribute('data-court-id');
    expect(courtId).toBeTruthy();

    // Navigate directly to URL with selected param — tests SSR-rendered info window
    await page.goto(`${BASE}/admin/courts?selected=${courtId}`);
    await page.waitForSelector('[data-testid="admin-courts-map-card"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const infoWindow = page.locator('[data-testid="admin-courts-info-window"]');
    await expect(infoWindow).toBeVisible({ timeout: 8000 });
    await expect(infoWindow).toHaveAttribute('data-court-id', courtId ?? '');

    const editLink = infoWindow.locator(
      '[data-testid="admin-courts-marker-edit"]'
    );
    await expect(editLink).toBeVisible();
    await expect(editLink).toHaveAttribute(
      'href',
      `/admin/courts?edit=${courtId}`
    );
  });

  test('removing ?selected hides the info window', async ({ page }) => {
    const firstMarker = page.locator('[data-testid="admin-courts-marker"]').first();
    const courtId = await firstMarker.getAttribute('data-court-id');
    expect(courtId).toBeTruthy();

    await page.goto(`${BASE}/admin/courts?selected=${courtId}`);
    await page.waitForSelector('[data-testid="admin-courts-info-window"]');

    await page.goto(`${BASE}/admin/courts`);
    await page.waitForSelector('[data-testid="admin-courts-map-card"]');
    await page.waitForTimeout(500);

    await expect(
      page.locator('[data-testid="admin-courts-info-window"]')
    ).not.toBeVisible();
  });

  test('Google Maps iframe loads with free embed URL', async ({ page }) => {
    await page.waitForSelector('[data-testid="admin-courts-map-card"]');
    await page.waitForTimeout(2000);

    const iframe = page.locator('[data-testid="admin-courts-map-iframe"]');
    await expect(iframe).toBeVisible({ timeout: 10000 });
    const src = await iframe.getAttribute('src');
    expect(src).toMatch(/^https:\/\/www\.google\.com\/maps\?/);
    expect(src).toContain('output=embed');
    expect(src).toMatch(/[?&]q=/);
  });
});
