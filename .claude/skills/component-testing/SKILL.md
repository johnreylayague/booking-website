---
name: component-testing
description: Use when testing specialized UI components — maps, calendars, date pickers, rich editors, embeds, or chart libraries.
---

# Component Testing

## Trigger
When the QA agent encounters a component that is not a plain HTML form or button:
- Google Maps iframe (court location display)
- Calendar / date-picker (availability selection)
- Rich text editor
- Data chart
- Embedded iframe (YouTube, payment widget, etc.)
- Multi-step wizard or multi-page modal
- Custom select / combobox

## When NOT to invoke
- Plain form with standard inputs → use `form-validation-testing`
- Simple button/link navigation → use `ui-testing`
- Component is a black-box external embed with no app logic → note it, verify it loads, skip deeper testing
- Full E2E flow through multiple components → use `playwright-testing` (QA scope)

## Procedure

1. **Read the component file** — find the `*.tsx` and understand props, state, and dependencies.
2. **Load the page containing it** — navigate to the route that renders it.
3. **Verify it loads** — no blank space, no crash, no console error at load.
4. **Test interactions** — depends on component type:
   - **Map**: verify iframe/SDK loads, markers present, zoom/pan controls visible
   - **Calendar**: navigate months, select a date, verify unavailable dates are disabled
   - **Date picker**: open, pick date, verify the value propagates to the form
   - **Rich editor**: type, bold, italic, verify output sanitization (for XSS)
   - **Chart**: verify data renders, labels present, responsive on resize
5. **Test loading state** — mock slow data, verify skeleton or spinner.
6. **Test empty state** — verify component shows helpful empty state.
7. **Test error state** — force an error (e.g., network failure), verify graceful degradation.
8. **Responsiveness** — verify component fits mobile viewport without horizontal scroll.

## Reusable references
- `docs/testing/SELECTORS.md` — selector priority
- `tests/helpers.ts` — `captureConsoleErrors`
- `docs/testing/TEST_USERS.md` — test accounts

## Output
- Component type identified
- Load / interaction / error / empty / responsiveness results
- Bugs filed per failure mode
- Screenshots per failure
