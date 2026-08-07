---
name: playwright-testing
description: Use when the QA Engineer needs ad-hoc browser automation for bug reproduction, exploratory probing outside tests/, screenshot capture, console/network monitoring, or scripted multi-step user-flow simulation in the running dev server.
---

# Playwright Testing (QA Bug-Repro Scope)

## Trigger
When the QA agent needs to:
- Reproduce a specific bug with a scripted browser flow
- Capture screenshots + console errors + network logs for a defect
- Simulate a multi-step user journey outside `tests/`
- Probe the live dev server with custom Playwright scripts
- Monitor console/network for unexpected errors during a session

## When NOT to invoke
- Running the official test suite → defer to the existing `playwright-testing` skill (suite runner)
- Full E2E workflow → defer to `playwright-e2e` skill
- Exploratory first-touch of an unknown route → use `exploratory-testing` first
- You need `agent-browser` MCP tooling → that is available via the harness, use it directly

## Procedure

1. **Confirm dev server is up** — `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000` must return 200.
2. **Identify the reproduction steps** — from the bug report or charter, list each step as a Playwright action.
3. **Draft the script** — use `page.goto`, `page.click`, `page.fill`, `page.waitForURL`, `page.screenshot`, `page.on('console', ...)`.
   ```typescript
   const errors: string[] = [];
   page.on('console', msg => {
     if (msg.type() === 'error') errors.push(msg.text());
   });
   await page.goto('http://localhost:3000/courts/1');
   await page.getByRole('button', { name: 'Book Now' }).click();
   // ... more steps
   await page.screenshot({ path: `tmp/bug-${Date.now()}.png` });
   console.log('Console errors:', errors);
   ```
4. **Execute** — run the script via `node --experimental-vm-modules` or inline. For persistent monitoring, write a temp `.spec.ts` and run `npx playwright test tmp/temp.spec.ts`.
5. **Capture evidence** — screenshot path, console output, network HAR if relevant.
6. **Report** — hand findings to `bug-reporting` skill.

## Reusable references
- Helpers: `tests/helpers.ts` (`captureConsoleErrors`, `adminLogin`, `customerLogin`, `verifySession`, `clearSession`)
- Test users: `docs/testing/TEST_USERS.md`
- Selectors: `docs/testing/SELECTORS.md`

## Output
- Screenshot per failure step
- Captured console errors
- Network excerpt (if relevant)
- Step-by-step narration of what happened vs what was expected
