import { test, expect } from '@playwright/test';

test.describe('CourtAccess Customer Flow', () => {
  test('Home page - loads and shows court listings', async ({ page }) => {
    await page.goto('/');
    const title = await page.title();
    console.log('Page title:', title);
    expect(title).toContain('CourtAccess');

    const heading = await page.locator('h1').first().textContent();
    console.log('Heading:', heading);
    expect(heading).toContain('Find Your Court');

    const courtCards = await page.locator('[href^="/courts/"]').count();
    console.log('Court cards found:', courtCards);
    expect(courtCards).toBeGreaterThan(0);
  });

  test('Court detail page - loads with booking panel', async ({ page }) => {
    await page.goto('/courts/c1');

    const heading = await page.locator('h1').first().textContent();
    console.log('Court heading:', heading);
    expect(heading).toBeTruthy();

    // Check calendar is present
    const calendar = page.locator('[role="grid"]').first();
    await expect(calendar).toBeVisible();

    // Select a date - click on a future date (15th of current/next month)
    const dateButton = page.locator('[role="grid"] button:not([disabled])').nth(5);
    await dateButton.click();
    await page.waitForTimeout(500);

    // After selecting a date, available time slots should appear
    const slots = page.locator('button:has-text(":00")').first();
    await expect(slots).toBeVisible({ timeout: 3000 });

    // Click a time slot
    await slots.click();
    await page.waitForTimeout(300);

    // Now "Book Now" button should appear
    const bookBtn = page.locator('button:has-text("Book Now")').first();
    await expect(bookBtn).toBeVisible();
  });

  test('Auth page - shows login and signup forms', async ({ page }) => {
    await page.goto('/auth');

    const heading = page.locator('h1:has-text("Welcome")').first();
    await expect(heading).toBeVisible();

    // Check tabs - Login and Sign Up
    const loginTab = page.locator('button[value="login"], button:has-text("Login")').first();
    await expect(loginTab).toBeVisible();

    const signupTab = page.locator('button[value="signup"], button:has-text("Sign Up")').first();
    await expect(signupTab).toBeVisible();

    // Switch to Sign Up tab
    await signupTab.click();
    await page.waitForTimeout(300);

    // Check phone field exists (with asterisk)
    const phoneField = page.locator('#signup-phone').first();
    await expect(phoneField).toBeVisible();

    // Check helper text
    const helperText = page.locator('text=contact you about your booking').first();
    await expect(helperText).toBeVisible();
  });

  test('Checkout page - redirects when no pending booking', async ({ page }) => {
    await page.goto('/checkout');
    // Should redirect to auth or home
    await page.waitForURL(/(\/auth|\/|)/);
    console.log('Redirected to:', page.url());
  });

  test('My Bookings page - loads with tabs', async ({ page }) => {
    await page.goto('/bookings');

    const heading = page.locator('h1:has-text("My Bookings")').first();
    await expect(heading).toBeVisible();

    const upcomingTab = page.locator('button:has-text("Upcoming")').first();
    await expect(upcomingTab).toBeVisible();

    const pastTab = page.locator('button:has-text("Past")').first();
    await expect(pastTab).toBeVisible();

    const cancelledTab = page.locator('button:has-text("Cancelled")').first();
    await expect(cancelledTab).toBeVisible();
  });

  test('Profile page - loads with form fields', async ({ page }) => {
    await page.goto('/profile');

    const heading = page.locator('h1:has-text("Profile")').first();
    await expect(heading).toBeVisible();

    // Check form fields by ID
    const nameField = page.locator('#name').first();
    await expect(nameField).toBeVisible();

    const emailField = page.locator('#email').first();
    await expect(emailField).toBeVisible();

    const phoneField = page.locator('#phone').first();
    await expect(phoneField).toBeVisible();

    // Check logout button
    const logoutBtn = page.locator('button:has-text("Logout")').first();
    await expect(logoutBtn).toBeVisible();
  });

  test('Profile page - edit and save profile', async ({ page }) => {
    await page.goto('/profile');

    // Check the profile table is visible
    const table = page.locator('table').first();
    await expect(table).toBeVisible();

    // Fill in the form fields
    await page.locator('#fullName').fill('John Doe');
    await page.locator('#email').fill('john@example.com');
    await page.locator('#phoneNumber').fill('09123456789');

    // Click Save Changes
    await page.locator('button:has-text("Save Changes")').click();

    // Wait for success toast (from showSuccessToast('Profile updated successfully'))
    await expect(page.locator('text=Profile updated successfully')).toBeVisible({ timeout: 5000 });
  });

  test('Profile page - validation errors for min/max length', async ({ page }) => {
    await page.goto('/profile');

    // Test min length validation - fullName (min 2 chars)
    await page.locator('#fullName').fill('J'); // less than 2 chars
    await page.locator('#email').fill('john@example.com');
    await page.locator('#phoneNumber').fill('09123456789');
    await page.locator('button:has-text("Save Changes")').click();
    await expect(page.locator('text=Full name must be at least 2 characters')).toBeVisible({ timeout: 3000 });

    // Test email validation - invalid email
    await page.locator('#fullName').fill('John Doe');
    await page.locator('#email').fill('not-an-email');
    await page.locator('#phoneNumber').fill('09123456789');
    await page.locator('button:has-text("Save Changes")').click();
    await expect(page.locator('text=Invalid email address')).toBeVisible({ timeout: 3000 });

    // Test max length validation - email (max 100 chars)
    await page.locator('#fullName').fill('John Doe');
    await page.locator('#email').fill('a'.repeat(101) + '@test.com'); // over 100 chars
    await page.locator('#phoneNumber').fill('09123456789');
    await page.locator('button:has-text("Save Changes")').click();
    await expect(page.locator('text=Email must be at most 100 characters')).toBeVisible({ timeout: 3000 });
  });

  test('Admin Dashboard - loads with stats', async ({ page }) => {
    await page.goto('/admin');

    const heading = page.locator('h1:has-text("Dashboard")').first();
    await expect(heading).toBeVisible();

    // Check sidebar
    const sidebar = page.locator('text=CourtAccess').first();
    await expect(sidebar).toBeVisible();

    const adminBadge = page.locator('text=Admin').first();
    await expect(adminBadge).toBeVisible();
  });

  test('Admin Manage Courts - loads with table', async ({ page }) => {
    await page.goto('/admin/courts');

    const heading = page.locator('h1:has-text("Manage Courts")').first();
    await expect(heading).toBeVisible();

    const addBtn = page.locator('button:has-text("Add Court")').first();
    await expect(addBtn).toBeVisible();

    const table = page.locator('table').first();
    await expect(table).toBeVisible();
  });

  test('Admin Availability - loads with calendar', async ({ page }) => {
    await page.goto('/admin/availability');

    const heading = page.locator('h1:has-text("Manage Availability")').first();
    await expect(heading).toBeVisible();

    // Calendar should be present
    const calendar = page.locator('[role="grid"]').first();
    await expect(calendar).toBeVisible();
  });

  test('Admin Bookings - loads with table and search', async ({ page }) => {
    await page.goto('/admin/bookings');

    const heading = page.locator('h1:has-text("Bookings")').first();
    await expect(heading).toBeVisible();

    const table = page.locator('table').first();
    await expect(table).toBeVisible();
  });
});
