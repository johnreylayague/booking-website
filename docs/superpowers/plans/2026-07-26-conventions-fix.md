# Conventions Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix inconsistencies and gaps found in code review across 03, 05, and 06 conventions docs.

**Architecture:** Three files, targeted text replacements. Changes are independent — all three tasks can be executed in any order.

**Tech Stack:** Markdown

---

## Task 1: Fix 03-developer-guide.md

**Files:**
- Modify: `docs/workflow/03-developer-guide.md`

- [ ] **Step 1: Read file to confirm current content**

Run: `Read docs/workflow/03-developer-guide.md`

- [ ] **Step 2: Replace Admin Feature Structure placeholder notation (lines 65-70)**

Replace:
```
    [name]-search.tsx         # Search input + URL param sync
    [name]-pagination-client.tsx  # Pagination controls (client)
    [name]-dialog.tsx         # Dialog wrapper (client) — open/close + renders form
    [name]-form.tsx           # Form UI + submission
    [name]-actions-cell.tsx   # Table row actions (edit/delete)
    [name]-table-skeleton.tsx  # Loading skeleton for table rows
```
With:
```
    <feature>-search.tsx         # Search input + URL param sync
    <feature>-pagination-client.tsx  # Pagination controls (client)
    <feature>-dialog.tsx         # Dialog wrapper (client) — open/close + renders form
    <feature>-form.tsx           # Form UI + submission
    <feature>-actions-cell.tsx   # Table row actions (edit/delete)
    <feature>-table-skeleton.tsx  # Loading skeleton for table rows
```

- [ ] **Step 3: Replace dialog code comment placeholder (line 76)**

Replace:
```
// app/admin/[feature]/_components/[name]-dialog.tsx
```
With:
```
// app/admin/[feature]/_components/<feature>-dialog.tsx
```

- [ ] **Step 4: Replace [Name]Form references in dialog code (lines 89, 91, 100)**

Replace:
```
import { [Name]Form } from './[name]-form';
```
With:
```
import { <Feature>Form } from './<feature>-form';
```

Replace:
```
export function [Name]Dialog(props: [Name]FormProps) {
```
With:
```
export function <Feature>Dialog(props: <Feature>FormProps) {
```

Replace:
```
<[Name]Form {...props} onSuccess={() => setOpen(false)} />
```
With:
```
<Feature>Form {...props} onSuccess={() => setOpen(false)} />
```

- [ ] **Step 5: Fix DialogTrigger syntax (line 95)**

Replace:
```
<DialogTrigger render={<Button><PlusIcon className="size-4 mr-2" />Add</Button>} />
```
With:
```
<DialogTrigger asChild>
  <Button><PlusIcon className="size-4 mr-2" />Add</Button>
</DialogTrigger>
```

- [ ] **Step 6: Commit**

```bash
git add docs/workflow/03-developer-guide.md
git commit -m "docs: fix placeholder notation and DialogTrigger in 03-developer-guide"
```

---

## Task 2: Fix 05-frontend-conventions.md

**Files:**
- Modify: `docs/workflow/05-frontend-conventions.md`

- [ ] **Step 1: Read file to confirm current content**

Run: `Read docs/workflow/05-frontend-conventions.md`

- [ ] **Step 2: Remove stale reference (line 5)**

Replace:
```
## Forms

See `03-developer-guide.md` for full form patterns.

### Quick Reference
```
With:
```
## Forms

### Quick Reference
```

- [ ] **Step 3: Add cross-reference to Client Forms header**

After the "Client Forms" section header line (line 27), add:
```
> For server action validation flow, see `06-backend-conventions.md`
```

- [ ] **Step 4: Add table-skeleton to Admin List Pages structure (line 198)**

After `add-<feature>-dialog.tsx`, add `<feature>-table-skeleton.tsx` as a new entry.

Replace:
```
    ├── add-<feature>-dialog.tsx
    └── <feature>-actions-cell.tsx  ← row actions (edit/delete)
```
With:
```
    ├── add-<feature>-dialog.tsx
    ├── <feature>-actions-cell.tsx  ← row actions (edit/delete)
    └── <feature>-table-skeleton.tsx  ← loading skeleton
```

- [ ] **Step 5: Commit**

```bash
git add docs/workflow/05-frontend-conventions.md
git commit -m "docs: fix stale reference and add table-skeleton in 05-frontend-conventions"
```

---

## Task 3: Fix 06-backend-conventions.md

**Files:**
- Modify: `docs/workflow/06-backend-conventions.md`

- [ ] **Step 1: Read file to confirm current content**

Run: `Read docs/workflow/06-backend-conventions.md`

- [ ] **Step 2: Replace [name]Action placeholder (line 16)**

Replace:
```
export async function [name]Action(
```
With:
```
export async function <feature>Action(
```

- [ ] **Step 3: Replace [name]Schema in Action Pattern (line 24)**

Replace:
```
  const result = [name]Schema.safeParse(rawData);
```
With:
```
  const result = <feature>FormSchema.safeParse(rawData);
```

- [ ] **Step 4: Replace [Name]FormState in Action Pattern (line 19)**

Replace:
```
): Promise<[Name]FormState> {
```
With:
```
): Promise<<Feature>FormState> {
```

- [ ] **Step 5: Replace [Name]FormState in Form State Shape (line 40)**

Replace:
```
type [Name]FormState = {
```
With:
```
type <Feature>FormState = {
```

- [ ] **Step 6: Replace courtFormSchema with <feature>FormSchema in Add block (line 67)**

Replace:
```
  const result = courtFormSchema.safeParse(raw);
```
With:
```
  const result = <feature>FormSchema.safeParse(raw);
```

- [ ] **Step 7: Replace courtFormSchema with <feature>FormSchema in Update block (line 119)**

Replace:
```
  const result = courtFormSchema.safeParse(raw);
```
With:
```
  const result = <feature>FormSchema.safeParse(raw);
```

- [ ] **Step 8: Replace [name]Schema in Zod Schemas (line 207)**

Replace:
```
- Named export for each schema: `export const [name]Schema = z.object({...})`
```
With:
```
- Named export for each schema: `export const <feature>FormSchema = z.object({...})`
```

- [ ] **Step 9: Replace [Name]FormData in Zod Schemas (line 208)**

Replace:
```
- Type inference: `export type [Name]FormData = z.infer<typeof [name]Schema>`
```
With:
```
- Type inference: `export type <Feature>FormData = z.infer<typeof <feature>FormSchema>`
```

- [ ] **Step 10: Add cross-reference to CRUD Actions header**

After the "CRUD Actions" section header line (line 47), add:
```
> For client form implementation, see `05-frontend-conventions.md`
```

- [ ] **Step 11: Document showSuccessToast import path (line 247)**

Replace:
```
- Use `showSuccessToast()` for success messages
```
With:
```
- Use `showSuccessToast()` from `@/lib/utils/toast-utils` for success messages
```

- [ ] **Step 12: Add z.flattenError note to Zod Schemas section (after line 233)**

After the Schema Patterns code block, add:
```markdown
**Error flattening:** Use `z.flattenError(result.error).fieldErrors` to convert Zod errors to the `Record<string, string[]>` format.
```

- [ ] **Step 13: Commit**

```bash
git add docs/workflow/06-backend-conventions.md
git commit -m "docs: fix placeholder notation and add cross-references in 06-backend-conventions"
```
