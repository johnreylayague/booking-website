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

## Form Architecture

Forms follow a 3-layer pattern:

1. **Schema** (`lib/schemas/[name]-schema.ts`) — Zod validation + types + form state
2. **Server Action** (`lib/actions/[name]-actions.ts`) — validates, DB ops, returns `FormState`
3. **Form Component** (`app/(main)/[feature]/_components/[name]-form.tsx`) — React Hook Form + shadcn/ui Field

### Schema Pattern

```typescript
// lib/schemas/[name]-schema.ts
import { z } from 'zod';

export const [name]Schema = z.object({
  // fields with validation
});

export type [Name]FormData = z.infer<typeof [name]Schema>;

export type [Name]FormState = {
  errors?: Record<string, string[]>;
  success?: boolean;
} | null;
```

### Server Action Pattern

```typescript
// lib/actions/[name]-actions.ts
'use server';

import { z } from 'zod';
import { [name]Schema } from '@/lib/schemas/[name]-schema';

export async function [name]Action(
  _: unknown,
  formData: FormData
): Promise<[Name]FormState> {
  const rawData = Object.fromEntries(formData);
  const result = [name]Schema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  try {
    // DB operation
    return { success: true };
  } catch (error) {
    console.error('[operation] failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```

### Form Component Pattern

```typescript
// app/[feature]/_components/[name]-form.tsx
'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { [name]Schema, type [Name]FormData } from '@/lib/schemas/[name]-schema';
import { [name]Action } from '@/lib/actions/[name]-actions';
import { showFormError } from '@/lib/utils/toast-utils';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function [Name]Form({ onSuccess }: { onSuccess?: () => void }) {
  const { handleSubmit, control, setError } = useForm<[Name]FormData>({
    resolver: zodResolver([name]Schema),
  });
  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: [Name]FormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });

      const result = await [name]Action(formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof [Name]FormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }

      onSuccess?.();
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="fieldName"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Label</FieldLabel>
            <Input {...field} value={field.value ?? ''} id={field.name} />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Button type="submit" disabled={isPending}>
        {isPending ? 'Loading...' : 'Submit'}
      </Button>
    </form>
  );
}
```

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
