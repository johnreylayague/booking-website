---
name: regression-testing
description: Use when verifying that existing functionality still works after any change — running the Playwright test suite and smoke-testing main user journeys.
---

# Regression Testing

## Trigger
When the QA agent needs to confirm:
- A code change did not break existing functionality
- After a PR or local change, main user journeys still pass
- The Playwright test suite passes locally before reporting the branch as clean
- Critical paths (login → book → view booking) still work end-to-end

## When NOT to invoke
- Testing new functionality (no existing test coverage) → use `exploratory-testing`
- Finding bugs to report → use the appropriate targeted skill
- This skill is about confirming known-good paths still work

## Procedure

1. **Read the test suite** — `tests/` directory. Note which spec files cover the affected area.
2. **Run the full suite** (or relevant subset):
   ```
   npx playwright test
   # Or for a specific area:
   npx playwright test tests/auth/
   npx playwright test tests/courts/
   ```
3. **Capture results** — note pass/fail per spec file, total time, any flakiness (tests that occasionally fail).
4. **Smoke-test critical journeys** manually (if test coverage is thin):
   - Journey 1: Public home → court detail → login (customer) → book → view booking → cancel
   - Journey 2: Admin login → admin dashboard → add court → verify court appears
   - Journey 3: Staff login → view bookings list → check availability
5. **For each journey** — use the helpers from `tests/helpers.ts`, execute step-by-step, assert end state.
6. **File bugs** for every regression — clearly label as REGRESSION, cite which commit or change likely introduced it.
7. **Tail dev log** after each server action; run MariaDB triage if needed.

## What is NOT a regression
- `lib/mock-data.ts:39` build error — this is a known baseline, do NOT file as regression
- Pre-existing test failures that were failing before the current change (check git log)

## Reusable references
- Test suite: `tests/` directory
- Helpers: `tests/helpers.ts`
- Workflows: `docs/testing/WORKFLOWS.md`
- App map: `docs/testing/APP_MAP.md`

## Output
- Test suite results: pass / fail / flakiness per spec
- Smoke-test results per journey
- Regressions filed with: file:line of breakage, what changed (if known), severity
- `lib/mock-data.ts` exclusion noted
