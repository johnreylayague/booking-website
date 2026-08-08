---
name: accessibility-testing
description: Use when verifying keyboard navigation, focus visibility, ARIA attributes, form labels, semantic landmarks, alt text, and screen reader compatibility.
---

# Accessibility Testing

## Trigger
When the QA agent needs to verify:
- Tab key navigates focus through all interactive elements in logical order
- Focus indicators are visible (no `outline: none` without alternative)
- Form inputs have associated `<label>` elements
- Buttons have accessible names (not empty or `aria-label`)
- Images have alt text (or are `role="presentation"`)
- Modal dialogs trap focus correctly
- Dropdown/select menus are keyboard-accessible
- Page has correct heading hierarchy (`<h1>` → `<h2>` → `<h3>`, no skips)
- Color contrast is sufficient (4.5:1 for normal text, 3:1 for large text)
- ARIA live regions announce dynamic content updates

## When NOT to invoke
- Testing visual layout → use `ui-testing`
- Testing form submission behavior → use `form-validation-testing`
- Testing authentication → use `authentication-testing`
- App has no accessibility requirements → skip

## Procedure

1. **Read the route spec** — `docs/testing/pages/<route>.md` if it exists.
2. **Keyboard navigation audit**:
   - Press Tab from top of page — verify all focusable elements receive focus in logical order
   - Verify focus never gets trapped (modal: focus stays inside; dropdown: focus can escape)
   - Verify `outline: none` is not used without an alternative visible focus indicator
3. **Form accessibility**:
   - Inspect each `<input>` — must have `<label>` with matching `htmlFor` or `aria-label`
   - Error messages must be programmatically associated (not just visually placed near the field)
4. **Semantic HTML check** — view page source, verify:
   - One `<main>` landmark per page
   - One `<h1>` per page
   - `<nav>` for navigation regions
   - `<header>` / `<footer>` present where expected
5. **Image alt text** — all `<img>` tags must have `alt` attribute (empty `alt=""` for decorative images).
6. **Dynamic content** — for toasts, loading spinners, error messages: check for `aria-live="polite"` or `aria-live="assertive"`.
7. **Color contrast** — use browser devtools or axe-core to check contrast ratios for body text and interactive elements.
8. **Optional axe-core scan** — run `npx playwright test` with `@axe-core/playwright` if available:
   ```typescript
   import AxeBuilder from '@axe-core/playwright';
   const results = await new AxeBuilder({ page }).analyze();
   console.log(results.violations);
   ```

## Reusable references
- Selectors: `docs/testing/SELECTORS.md`
- App routes: `docs/testing/APP_MAP.md`
- Helpers: `tests/helpers.ts`

## Output
- Keyboard navigation path traced
- Focus trap check
- Per-form-field: label association status
- Semantic HTML issues
- Missing alt text
- ARIA issues
- Contrast ratio failures
- Bugs filed with WCAG criterion cited (e.g., WCAG 2.1 AA, 4.1.2)
