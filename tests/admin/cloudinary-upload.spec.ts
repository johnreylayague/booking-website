import { test, expect, type Page } from '@playwright/test';

const ADMIN_LOGIN_PATH = '/auth/admin/login';
const SIGN_ENDPOINT = '/api/cloudinary/sign';

async function loginAsAdmin(page: Page) {
  await page.goto(ADMIN_LOGIN_PATH);
  await page.getByRole('button', { name: /login as admin/i }).click();
  await page.waitForURL(/\/admin(\?|$|\/)/, { timeout: 15_000 });
  // The form's router.push('/admin') can fire before the session cookie is
  // visible to page.request. Wait for the admin shell to render — same
  // pattern as tests/admin/pagination.spec.ts.
  await expect(
    page.getByRole('heading', { name: /admin dashboard/i })
  ).toBeVisible({ timeout: 15_000 });
}

/**
 * Customer login lives at /auth/customer in this repo (tabbed login/signup).
 * The login form pre-fills with NEXT_PUBLIC_CUSTOMER_EMAIL/_PASSWORD (same
 * convention as the cashier helper in tests/helpers/auth.ts), so we just
 * submit the form and wait for the redirect off /auth/customer.
 */
async function loginAsCustomer(page: Page) {
  await page.goto('/auth/customer');
  await page
    .locator('input[name="email"]')
    .fill(process.env.NEXT_PUBLIC_CUSTOMER_EMAIL ?? '');
  await page
    .locator('input[name="password"]')
    .fill(process.env.NEXT_PUBLIC_CUSTOMER_PASSWORD ?? '');
  await page.getByRole('button', { name: /login as customer/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/auth/customer'));
}

test.describe('/api/cloudinary/sign', () => {
  test('returns 401 when unauthenticated', async ({ request }) => {
    const res = await request.get(SIGN_ENDPOINT);
    expect(res.status()).toBe(401);
  });

  test('returns 403 when authenticated but not admin', async ({ page }) => {
    test.skip(
      !process.env.NEXT_PUBLIC_CUSTOMER_EMAIL ||
        !process.env.NEXT_PUBLIC_CUSTOMER_PASSWORD,
      'Customer seed env vars (NEXT_PUBLIC_CUSTOMER_EMAIL/_PASSWORD) missing — TODO: add customer seed once available.'
    );
    await loginAsCustomer(page);
    // page.request shares cookies with the page (unlike the `request` fixture
    // which gets a fresh APIRequestContext).
    const res = await page.request.get(SIGN_ENDPOINT);
    expect(res.status()).toBe(403);
  });

  test('returns expected payload when authenticated as admin', async ({
    page,
  }) => {
    await loginAsAdmin(page);
    const res = await page.request.get(SIGN_ENDPOINT);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      cloudName: expect.any(String),
      apiKey: expect.any(String),
      timestamp: expect.any(Number),
      signature: expect.any(String),
      folder: 'courts',
      uploadPreset: expect.any(String),
    });
    expect(body.signature.length).toBeGreaterThan(20);
  });
});
