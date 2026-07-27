# 03-Developer-Guide Update — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update `03-developer-guide.md` with correct folder structure, admin feature structure, and naming conventions from the actual codebase.

**Architecture:** Single markdown file edit — three targeted replacements in `docs/workflow/03-developer-guide.md`. All changes are independent and can be done in one task.

**Tech Stack:** Markdown

---

## File: `docs/workflow/03-developer-guide.md`

---

### Task 1: Update Folder Structure, Admin Feature Structure, and Naming Conventions

**Files:**
- Modify: `docs/workflow/03-developer-guide.md`

- [ ] **Step 1: Read current file**

Run: `Read docs/workflow/03-developer-guide.md`

- [ ] **Step 2: Replace Folder Structure (lines 16-31)**

Replace lines 16-31 with:

```markdown
## Folder Structure

app/
  (public)/            # Public routes (auth, landing, court browsing)
  (protected)/
    (customer)/       # Customer-facing routes (booking, profile, checkout)
    admin/            # Admin dashboard routes
lib/
  actions/            # Server actions (*-actions.ts)
  schemas/            # Zod validation (*-schema.ts)
  queries/            # Database queries (*.ts in lib/queries/)
  utils/              # Utilities (cn(), toast-utils, etc.)
components/
  ui/                 # shadcn/ui components
  shared/             # App-wide shared components
  admin/              # Admin-specific components
```

- [ ] **Step 3: Replace Admin Feature Structure (lines 52-62)**

Replace lines 52-62 with:

```markdown
## Admin Feature Structure

app/(protected)/admin/[feature]/
  page.tsx                    # Server component — fetches data, passes to client
  loading.tsx                 # Loading skeleton
  _components/
    [name]-search.tsx         # Search input + URL param sync
    [name]-pagination-client.tsx  # Pagination controls (client)
    [name]-dialog.tsx         # Dialog wrapper (client) — open/close + renders form
    [name]-form.tsx           # Form UI + submission
    [name]-actions-cell.tsx   # Table row actions (edit/delete)
    [name]-table-skeleton.tsx  # Loading skeleton for table rows
```

- [ ] **Step 4: Add rows to Naming Conventions table**

After the Form dialogs row (`| Form dialogs | `*-dialog.tsx` | `add-court-dialog.tsx` |`), add:

```markdown
| Search | `*-search.tsx` | `courts-search.tsx` |
| Pagination client | `*-pagination-client.tsx` | `courts-pagination-client.tsx` |
| Table skeleton | `*-table-skeleton.tsx` | `courts-table-skeleton.tsx` |
| Actions cell | `*-actions-cell.tsx` | `court-actions-cell.tsx` |
```

- [ ] **Step 5: Commit**

```bash
git add docs/workflow/03-developer-guide.md
git commit -m "docs: update 03-developer-guide to match actual codebase structure"
```
