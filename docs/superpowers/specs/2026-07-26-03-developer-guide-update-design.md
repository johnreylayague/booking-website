# 03-Developer-Guide Update Design

**Date:** 2026-07-26
**Status:** Approved

## Overview

Update `03-developer-guide.md` to match the actual codebase structure. Three sections need changes: Folder Structure, Admin Feature Structure, and Naming Conventions.

## Changes

### 1. Folder Structure

Replace the current folder structure (lines 16-31) with:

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

### 2. Admin Feature Structure

Replace the current Admin Feature Structure (lines 52-62) with:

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

### 3. Naming Conventions

Add these rows to the existing table (after the Form dialogs row):

| Item | Convention | Example |
|---|---|---|
| Search | `*-search.tsx` | `courts-search.tsx` |
| Pagination client | `*-pagination-client.tsx` | `courts-pagination-client.tsx` |
| Table skeleton | `*-table-skeleton.tsx` | `courts-table-skeleton.tsx` |
| Actions cell | `*-actions-cell.tsx` | `court-actions-cell.tsx` |
