import { test as base } from '@playwright/test';

/**
 * Custom test fixtures extending Playwright's base test.
 * Add shared fixtures here to keep test files DRY.
 */

/**
 * Provide a unique email for each test run.
 * Use within a test: test('something', async ({ uniqueEmail }) => { ... });
 */
export const test = base.extend<{ uniqueEmail: string }>({
  uniqueEmail: async ({}, use) => {
    await use(`test${Date.now()}@example.com`);
  },
});

export { expect } from '@playwright/test';
