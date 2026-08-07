---
name: exploratory-testing
description: Use when touching a new route or feature for the first time and needing a structured charter-driven probe.
---

# Exploratory Testing

## Trigger
When the QA agent encounters a route or feature with no prior test coverage and needs to form a test charter before diving in.

## When NOT to invoke
- Route already covered by `docs/testing/pages/<route>.md` with a defined charter → use that spec directly
- Same feature already explored in this session → move to targeted skill
- Primary goal is a specific failure mode (e.g., "find XSS") → use `security-testing` or `form-validation-testing` directly

## Procedure

1. **Read the route spec** — if `docs/testing/pages/<route>.md` exists, read it now.
2. **Cross-check the implementation** — read `app/.../page.tsx` and any `app/.../route.ts`. List all interactive elements (buttons, inputs, links, modals, dropdowns).
3. **Identify the surface** — forms, booking panels, maps, embeds, calendar pickers, rich text editors, etc.
4. **Draft a charter** — a one-sentence mission: "As a customer, I will explore booking a court to see where the flow breaks."
5. **Execute the charter** — click, type, navigate, scroll. Pay attention to:
   - Loading states (spinners, skeletons)
   - Empty states (no data, no results)
   - Error states (network failure, session expiry)
   - Edge cases (long input, special characters, rapid clicking)
6. **Note findings** — for each anomaly, capture screenshot + console + network trace.
7. **Decide next skill** — based on what you found, invoke the appropriate targeted skill (e.g., `form-validation-testing` if you hit a form, `component-testing` if you hit a map or calendar).

## Reusable references
- Selectors: `docs/testing/SELECTORS.md`
- Test users: `docs/testing/TEST_USERS.md`
- Workflows: `docs/testing/WORKFLOWS.md`
- Helpers: `tests/helpers.ts` (`adminLogin`, `customerLogin`, `captureConsoleErrors`)

## Output
- Charter statement
- List of interactive elements found
- Surface type (form / map / calendar / embed / etc.)
- Anomalies (screenshot + console per anomaly)
- Recommended next skill(s) to invoke
