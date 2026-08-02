# Developer Guide

## Quick Start

```bash
npm install
npm run dev
```

## Dev Workflow

1. Branch per feature/fix
2. Write code → run `npm run lint` before committing
3. Submit PR for review

## Folder Structure

```
app/
  (public)/            # Public routes (auth, landing, court browsing)
  (protected)/
    (customer)/       # Customer-facing routes (booking, profile, checkout)
    admin/            # Admin dashboard routes
lib/
  schemas/            # Zod validation (*-schema.ts)
  queries/            # Database queries (*.ts in lib/queries/)
  utils/              # Utilities (cn(), toast-utils, etc.)
actions/                # Server actions (*-actions.ts) at root
services/               # Service layer (auth + business rules) at root
components/
  ui/                 # shadcn/ui components
  shared/             # App-wide shared components
  admin/              # Admin-specific components
```

## Naming Conventions

| Item | Convention | Example |
|---|---|---|
| Server actions | `*-actions.ts` | `auth-actions.ts` |
| Zod schemas | `*-schema.ts` | `auth-schema.ts` |
| Form components | `*-form.tsx` | `login-form.tsx` |
| Form dialogs | `*-dialog.tsx` | `add-court-dialog.tsx` |
| Search | `*-search.tsx` | `courts-search.tsx` |
| Pagination client | `*-pagination-client.tsx` | `courts-pagination-client.tsx` |
| Table skeleton | `*-table-skeleton.tsx` | `courts-table-skeleton.tsx` |
| Actions cell | `*-actions-cell.tsx` | `court-actions-cell.tsx` |
| DB queries | `*.ts` in `lib/queries/` | `lib/queries/court.ts` |
| React components | PascalCase | `LoginForm`, `CourtCard` |
| Utilities | camelCase | `cn()`, `formatDate()` |

## Code Standards

- **TypeScript strict mode** — no `any`, use `unknown` and narrow
- **No inline styles** — Tailwind classes only
- **No magic numbers** — use named constants
- **Server/client boundary** — `'use server'` / `'use client'` directives

## Admin Feature Structure

```
app/(protected)/admin/[feature]/
  page.tsx                    # Server component — fetches data, passes to client
  loading.tsx                 # Loading skeleton
  _components/
    <feature>-search.tsx         # Search input + URL param sync
    <feature>-pagination-client.tsx  # Pagination controls (client)
    add-<feature>-dialog.tsx    # Add dialog wrapper (client) — open/close + renders form
    <feature>-form.tsx           # Form UI + submission
    <feature>-actions-cell.tsx   # Table row actions (edit/delete)
    <feature>-table-skeleton.tsx  # Loading skeleton for table rows
```

### Dialog Wrapper Pattern

```typescript
// app/(protected)/admin/[feature]/_components/add-<feature>-dialog.tsx
//                                   ^[feature] = Next.js route segment
//                         ^<feature> = code placeholder (kebab-case)
'use client';

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { <Feature>Form } from './<feature>-form';

export function <Feature>Dialog(props: <Feature>FormProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
  <Button><PlusIcon className="size-4 mr-2" />Add</Button>
</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New</DialogTitle>
        </DialogHeader>
        <<Feature>Form {...props} onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
```

## Reference Implementations

Copy from these real files instead of examples:

| Pattern | Source |
|---|---|
| Admin form with Select | `app/(protected)/admin/courts/_components/add-court-form.tsx` |
| Edit dialog | `app/(protected)/admin/courts/_components/edit-court-dialog.tsx` |
| Server action | `lib/actions/court-actions.ts` |
| Zod schema | `lib/schemas/court-schema.ts` |
| DB queries | `lib/queries/court.ts` |
