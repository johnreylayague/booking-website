---
name: playwright-testing
description: Use when checking website content, verifying pages load correctly, or running browser-based tests with Playwright
---

# Playwright Testing

## Overview
Use Playwright's test runner (`npx playwright test`) to verify website content and behavior. Always create proper test files in the `tests/` folder.

## When to Use
- Checking if a website/page is running
- Extracting text content from a page
- Verifying page elements exist
- Running browser-based assertions

## Core Pattern

**ALWAYS create test files in `tests/` folder** — never use `node -e` with raw Playwright scripts.

### Standard Test Structure

```typescript
import { test, expect } from '@playwright/test';

test('description of what you are testing', async ({ page }) => {
  await page.goto('http://localhost:3000');

  // Get page info
  const title = await page.title();
  console.log('Page title:', title);

  // Get text content
  const bodyText = await page.textContent('body');
  console.log('Body text:', bodyText);

  // Assertions
  expect(title).toBeTruthy();
  expect(bodyText).toBeTruthy();
});
```

### Running Tests

```bash
# Run a specific test file
npx playwright test tests/site-content.spec.ts

# Run with reporter
npx playwright test tests/site-content.spec.ts --reporter=line
```

## Key Methods

| Method | Purpose |
|--------|---------|
| `page.goto(url)` | Navigate to URL |
| `page.title()` | Get page `<title>` tag |
| `page.textContent(selector)` | Get visible text from element |
| `page.locator(selector)` | Find element(s) |
| `expect(value).toBeTruthy()` | Assert value exists |

## Common Patterns

**Extract specific element text:**
```typescript
const heading = await page.textContent('h1');
console.log('Heading:', heading);
```

**Check for element existence:**
```typescript
await expect(page.locator('nav')).toBeVisible();
```

## What NOT to Do

❌ **Never use raw Node scripts:**
```bash
node -e "const { chromium } = require('@playwright/test'); ..."
```

✅ **Always use proper test files** in `tests/` folder with `test()` and `expect()`.

## Project Setup

- `playwright.config.ts` — configured with `testDir: './tests'`
- Tests go in `tests/*.spec.ts`
- Run via `npx playwright test tests/filename.spec.ts`

## Troubleshooting

**Playwright not installed?** See `.claude/docs/notes/playwright-install-help.md` for installation instructions.
