---
name: playwright-install-help
description: Reference for Playwright installation errors
type: reference
---

# Playwright Installation Help

## When This Applies

Playwright is not installed and you encounter an error like:
- `Cannot find module '@playwright/test'`
- `playwright: command not found`

## Installation Steps

1. Install as dev dependency: `npm install -D @playwright/test`
2. Install Chromium browser: `npx playwright install chromium`
3. Verify: `npx playwright --version`

## Project Test Commands

- Run a test: `npx playwright test tests/filename.spec.ts`
- Test config: `playwright.config.ts` (testDir: `./tests`)
