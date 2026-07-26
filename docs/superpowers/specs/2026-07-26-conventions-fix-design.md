# Conventions Fix Design

**Date:** 2026-07-26
**Status:** Approved

## Overview

Fix all issues found in the code review of the conventions docs (03, 05, 06).

## CRITICAL Fixes

### C1: Fix stale reference in 05-frontend-conventions.md

**Location:** Line 5

**Before:**
```markdown
See `03-developer-guide.md` for full form patterns.
```

**After:** Remove this line entirely. The Client Forms section IS the full pattern — the reference to 03 is backwards.

---

### C2: Standardize placeholder notation

**Rule:** Use `<feature>` consistently for kebab-case plural feature names in code examples (e.g., `courts`, `bookings`). Use `[feature]` for Next.js route segment conventions (file paths).

**Files to update:**

- **03-developer-guide.md** — Replace in:
  - Admin Feature Structure (lines 65-70): `[name]-search.tsx` → `<feature>-search.tsx`, etc.
  - Code example (line 76): `// app/admin/[feature]/_components/[name]-dialog.tsx` → `// app/admin/[feature]/_components/<feature>-dialog.tsx`
  - Code example (lines 89, 91): `[Name]Form` → `<Feature>Form`
  - Note: Line 61 `app/(protected)/admin/[feature]/` is a Next.js route segment — leave as-is
- **06-backend-conventions.md** — Replace in:
  - `Action Pattern` section (line 16): `[name]Action` → `<feature>Action`
  - `Action Pattern` section (line 24): `[name]Schema` → `<feature>FormSchema`
  - `Form State Shape` (line 40): `[Name]FormState` → `<Feature>FormState`
  - `Zod Schemas` section (line 207): `[name]Schema` → `<feature>FormSchema`
  - `Zod Schemas` section (line 208): `[Name]FormData` → `<Feature>FormData`
  - CRUD Actions code blocks (lines 67, 119): `courtFormSchema` → `<feature>FormSchema` (see I4)
  - Note: Line 7 `lib/actions/[feature]-actions.ts` is a file path convention — leave as-is

**Also in 03:** Replace `[name]` in Admin Feature Structure file listing with `<feature>` consistent with the code example pattern.

Example mapping:
| Old | New |
|-----|-----|
| `[name]Action` | `<feature>Action` |
| `[name]Schema` | `<feature>FormSchema` |
| `[Name]FormState` | `<Feature>FormState` |
| `[name]FormData` | `<feature>FormData` |
| `courtFormSchema` | `<feature>FormSchema` |
| `[name]-search.tsx` (03) | `<feature>-search.tsx` |
| `[Name]Form` (03) | `<Feature>Form` |

---

## IMPORTANT Fixes

### I1: Add cross-references between 05 and 06

**In 05-frontend-conventions.md** — at the end of the "Client Forms" section header note:
```markdown
> For server action validation flow, see `06-backend-conventions.md`
```

**In 06-backend-conventions.md** — at the end of the "CRUD Actions" section header note:
```markdown
> For client form implementation, see `05-frontend-conventions.md`
```

### I2: Document showSuccessToast import path

**Location:** `06-backend-conventions.md` — Error Handling section (line 247)

**Before:**
```markdown
- Use `showSuccessToast()` for success messages
```

**After:**
```markdown
- Use `showSuccessToast()` from `@/lib/utils/toast-utils` for success messages
```

### I3: Add table-skeleton to 05 Admin List Pages structure

**Location:** `05-frontend-conventions.md` — Admin List Pages folder structure

Add `<feature>-table-skeleton.tsx` to the component list:
```
<feature>/
├── page.tsx
└── _components/
    ├── <feature>-search.tsx
    ├── <feature>-pagination-client.tsx
    ├── add-<feature>-dialog.tsx
    ├── <feature>-actions-cell.tsx
    └── <feature>-table-skeleton.tsx  ← add this
```

---

## MINOR Fixes

### M1: Document z.flattenError in Zod Schemas section

**Location:** `06-backend-conventions.md` — Zod Schemas section (after line 233)

After the Schema Patterns code block, add:
```markdown
**Error flattening:** Use `z.flattenError(result.error).fieldErrors` to convert Zod errors to the `Record<string, string[]>` format.
```

### M2: Fix Dialog Trigger syntax in 03

**Location:** `03-developer-guide.md` line 95

**Before:**
```tsx
<DialogTrigger render={<Button><PlusIcon className="size-4 mr-2" />Add</Button>} />
```

**After:** Use children pattern (current shadcn):
```tsx
<DialogTrigger asChild>
  <Button><PlusIcon className="size-4 mr-2" />Add</Button>
</DialogTrigger>
```
