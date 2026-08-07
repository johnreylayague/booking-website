---
name: ui-testing
description: Use when verifying the visual and interactive behavior of any UI surface — clicks, scrolls, navigation, state changes, sort, pagination, or modals.
---

# UI Testing

## Trigger
When the QA agent needs to verify that:
- Elements are visible and correctly labeled
- Clicking a button/link/nav item produces the expected result
- Sorting, filtering, or pagination works correctly
- Modals open and close properly
- Form submissions trigger the correct navigation or state update
- Responsive layout holds at different viewport sizes

## When NOT to invoke
- Testing form validation logic → use `form-validation-testing`
- Testing a specialized component (map, calendar, chart, embed) → use `component-testing`
- Testing keyboard / ARIA / accessibility → use `accessibility-testing`
- Testing auth flows → use `authentication-testing`
- Route has no prior spec and is completely unknown → use `exploratory-testing` first

## Procedure

1. **Read the route/page spec** — `docs/testing/pages/<route>.md`.
2. **Identify interactive elements** — buttons, links, inputs, dropdowns, tabs, sort controls, pagination.
3. **Pick selectors** per `docs/testing/SELECTORS.md` priority:
   ```
   1. data-testid
   2. getByRole / getByLabel / getByText
   3. input[name="..."]
   4. button[type="submit"]
   5. button:has-text("...")
   6. CSS (last resort)
   ```
4. **Draft assertions** — what should happen after each interaction.
5. **Execute** — interact with each element, assert state changes, capture console + network.
6. **Viewport check** — test at 1280×720 and 375×667 (mobile) for key flows.
7. **File bugs** for every failure — invoke `bug-reporting` skill.

## Reusable references
- Selectors: `docs/testing/SELECTORS.md`
- Test users: `docs/testing/TEST_USERS.md`
- Helpers: `tests/helpers.ts`
- App routes: `docs/testing/APP_MAP.md`

## Output
- Pass/fail per interactive element tested
- Screenshots on failure
- Console errors captured
- Navigation/state anomalies filed as bugs
