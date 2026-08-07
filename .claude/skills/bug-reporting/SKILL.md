---
name: bug-reporting
description: Use when the QA Engineer needs to formalize a defect into a structured bug report with severity, category, reproduction steps, and evidence.
---

# Bug Reporting

## Trigger
When the QA agent has found a defect and needs to produce a structured report for it.

Invoke this skill for every bug found during any testing session. Do not skip low-severity bugs — the report documents them even if they won't be fixed immediately.

## When NOT to invoke
- Bug is already filed → update the existing report instead of creating a duplicate
- The defect is a known-error in `docs/memory/known-errors.md` → note it in the report but do not file as new

## Procedure

1. **Gather evidence before writing** — screenshot, console log, network trace, DB snapshot. All must be captured before writing the report.
2. **Determine severity**:
   - **P0** — Data loss, data corruption, or security breach (e.g., XSS stealing sessions, SQL injection, RBAC bypass)
   - **P1** — Primary user flow broken (e.g., customer cannot book, admin cannot access dashboard)
   - **P2** — Secondary flow or edge case broken (e.g., pagination broken on page 3, date picker ignores timezone)
   - **P3** — Cosmetic, typo, or minor UX annoyance (e.g., button label misspelled, spinner wrong color)
3. **Determine category**: `auth | authz | ui | form | api | db | perf | accessibility | security | docker | regression | other`
4. **Write the report** — use the template below.
5. **File location** — if the bug is non-obvious and reusable (same root cause could affect other parts), prompt the parent agent to append to `docs/memory/known-errors.md` using the 5-field shape. Do NOT auto-write.
6. **Summarize in the QA report** — add the bug ID and one-line summary to the final report's "Failed" section.

## Bug Report Template

```markdown
# Bug Report — <one-line title>

**Severity**: P0 | P1 | P2 | P3
**Category**: auth | authz | ui | form | api | db | perf | accessibility | security | docker | regression | other
**Location**: <file:line, route, or component>
**Date observed**: YYYY-MM-DD
**Reporter**: qa-engineer

## Steps to reproduce
1. ...
2. ...

## Expected result
...

## Actual result
...

## Evidence
- Screenshot: <path or inline>
- Console: <captured message>
- Network: <request/response excerpt>
- DB: <mcp__mysql__run_select_query output>

## Possible cause
<file:line citation if known>

## Suggested fix
<1–3 line remediation hint, not a full patch>
```

## known-errors.md 5-field shape (for non-obvious + reusable bugs)

```markdown
## [<bug-id>] <one-line title>
- **Root cause**: <why this happens>
- **Fix**: <how to fix it>
- **Invalidated by**: <commit or change that removes this bug>
- **Confirmed**: YYYY-MM-DD
```

## Reusable references
- Known errors: `docs/memory/known-errors.md`
- Fix log: `docs/fix/errors.md`
- QA report template: `docs/tracker/handoff/<branch>/3-verify.md`

## Output
- Completed 9-field bug report
- Bug ID (sequential, e.g., `QA-001`)
- If non-obvious + reusable: note to parent agent to append to known-errors.md
- Bug added to final report "Failed" section
