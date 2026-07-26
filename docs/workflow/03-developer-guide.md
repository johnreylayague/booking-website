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
  (main)/           # Customer-facing routes
  admin/            # Admin dashboard routes
lib/
  actions/          # Server actions (*-actions.ts)
  schemas/          # Zod validation (*-schema.ts)
  queries/          # Database queries
  utils/            # Utilities
components/
  ui/               # shadcn/ui components
  shared/           # App-wide shared components
  admin/            # Admin-specific components
```

## Naming Conventions

| Item | Convention | Example |
|---|---|---|
| Server actions | `*-actions.ts` | `auth-actions.ts` |
| Zod schemas | `*-schema.ts` | `auth-schema.ts` |
| Form components | `*-form.tsx` | `login-form.tsx` |
| Form dialogs | `*-dialog.tsx` | `add-court-dialog.tsx` |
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
app/admin/[feature]/
  page.tsx                    # Server component — fetches data, passes to client
  loading.tsx                 # Loading skeleton
  _components/
    [name]-dialog.tsx         # Dialog wrapper (client) — open/close + renders form
    [name]-form.tsx           # Form UI + submission
    [name]-actions-cell.tsx   # Table row actions (edit/delete)
```

### Dialog Wrapper Pattern

```typescript
// app/admin/[feature]/_components/[name]-dialog.tsx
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
import { [Name]Form } from './[name]-form';

export function [Name]Dialog(props: [Name]FormProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button><PlusIcon className="size-4 mr-2" />Add</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New</DialogTitle>
        </DialogHeader>
        <[Name]Form {...props} onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
```

## Reference Implementations

Copy from these real files instead of examples:

| Pattern | Source |
|---|---|
| Admin form with Select | `app/admin/courts/_components/add-court-form.tsx` |
| Edit dialog | `app/admin/courts/_components/edit-court-dialog.tsx` |
| Server action | `lib/actions/court-actions.ts` |
| Zod schema | `lib/schemas/court-schema.ts` |
| DB queries | `lib/queries/court.ts` |
