# 03-Developer-Guide Refresh Design

**Date:** 2026-07-26
**Status:** Approved

## Overview

Trim `03-developer-guide.md` to remove content now covered by `05-frontend-conventions.md` and `06-backend-conventions.md`. Keep it as a lean quick-reference for onboarding and project overview.

## Changes

### Remove

**Form Architecture section (lines 52-181):**
- Schema Pattern → now in `06-backend-conventions.md`
- Server Action Pattern → now in `06-backend-conventions.md`
- Form Component Pattern → now in `05-frontend-conventions.md`
- Dialog Wrapper Pattern → keep (not in 05/06)

### Keep

| Section | Lines | Reason |
|---------|-------|--------|
| Quick Start | 1-9 | Useful onboarding |
| Dev Workflow | 10-15 | Useful onboarding |
| Folder Structure | 16-31 | Useful overview |
| Naming Conventions | 33-44 | Quick reference |
| Code Standards | 45-51 | Quick reference |
| Admin Feature Structure | 183-193 | Dialog wrapper pattern not covered elsewhere |
| Dialog Wrapper Pattern | 195-227 | Not in 05/06 |
| Reference Implementations | 229-240 | Points to real source files |

## Result

`03-developer-guide.md` shrinks from ~240 lines to ~60 lines. The three conventions docs become the authoritative source for patterns.

### Final Structure

```markdown
# Developer Guide

## Quick Start
## Dev Workflow
## Folder Structure
## Naming Conventions
## Code Standards
## Admin Feature Structure
## Reference Implementations
```

Each section is a brief summary with a pointer to the full convention doc for details.
