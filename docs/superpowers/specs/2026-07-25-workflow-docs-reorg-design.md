# Workflow Docs Reorganization Design

## Overview

Rename `docs/workflow/` files with proper numbered prefixes and remove obsolete files. Consolidate duplicate content where needed.

## Final Structure

```
docs/workflow/
  01-architecture.md      # System architecture & folder structure
  02-prd.md                # Product requirements document
  03-developer-guide.md    # Local setup, git workflow, code conventions
  04-design-system.md      # Design tokens, UI principles, visual language
  05-frontend-conventions.md  # Forms, components, UI patterns
  06-backend-conventions.md   # Server actions, schemas, data layer
  07-security.md           # Security rules & practices
  08-quality-report.md     # Code quality standards
  09-index.md             # Overview of workflow docs
```

## Changes Summary

### Rename Map

| Old Filename | New Filename |
|---|---|
| `00-index.md` | `09-index.md` |
| `01-prd.md` | `02-prd.md` |
| `02-architecture.md` | `01-architecture.md` |
| `03-dev-guide.md` | `03-developer-guide.md` |
| `04-design-spec.md` | `04-design-system.md` |
| `06-security.md` | `07-security.md` |
| `08-design-system.md` | `04-design-system.md` (merged) |
| `11-quality-report.md` | `08-quality-report.md` |
| `12-frontend-ui-rules.md` | `05-frontend-conventions.md` |
| `13-backend-security-rules.md` | `06-backend-conventions.md` |

### Delete

- `05-homepage-design-plan.md` — outdated, one-off design
- `07-refactor-summary.md` — historical, not current reference
- `09-implementation-plan.md` — redundant, covered by superpowers/plans
- `10-project-audit.md` — stale
- `14-plan-redo-organization.md` — meta/process doc, obsolete

### Merge

- `04-design-spec.md` + `08-design-system.md` → `04-design-system.md`

## File Contents

### 01-architecture.md
Existing `02-architecture.md` content — no content changes, only rename.

### 02-prd.md
Existing `01-prd.md` content — no content changes, only rename.

### 03-developer-guide.md
Expand current `03-dev-guide.md` to include:
- Folder structure overview
- Form conventions (RHF + Zod + shadcn pattern)
- Server action patterns
- Naming conventions

### 04-design-system.md
Merge existing `04-design-spec.md` and `08-design-system.md` content.

### 05-frontend-conventions.md
Rename from `12-frontend-ui-rules.md`. Expand with:
- shadcn/ui component usage
- React Hook Form + Zod patterns
- Tailwind class conventions
- Accessibility requirements

### 06-backend-conventions.md
Rename from `13-backend-security-rules.md`. Expand with:
- Server action file structure (`lib/actions/`)
- Zod schema patterns (`lib/schemas/`)
- Prisma query patterns (`lib/queries/`)
- Error handling conventions

### 07-security.md
Existing `06-security.md` content — no content changes, only rename.

### 08-quality-report.md
Existing `11-quality-report.md` content — no content changes, only rename.

### 09-index.md
Overview page pointing to each doc. Brief description of each file's purpose.

## Implementation

1. Create new files with new names
2. Merge content for `04-design-system.md`
3. Expand `03-developer-guide.md` with code conventions
4. Delete old files
5. Commit
