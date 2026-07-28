---
description: Document an implementation error and its fix
argument-hint: '<error-type|error-message|root-cause|fix|file>'
---

## /doc-error

Prompts for error details and appends to `docs/fix/errors.md`.

**Usage:**
```
/doc-error
```
Will prompt for:
- Error type (e.g., TypeScript Error, Console Hydration Error, Runtime Error)
- Error message (the exact error text)
- Root cause (why it happened)
- Fix applied (how it was fixed)
- File affected (path to the file)

**Auto-captured:**
- Current commit hash
- Date/time

**Format:** Appends as markdown to `docs/fix/errors.md`
