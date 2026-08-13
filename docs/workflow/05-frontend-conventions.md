# Frontend Conventions

## Forms

### Quick Reference

- Use `Controller` from react-hook-form, NOT `form.register()`
- Wrap fields in shadcn `Field` component with `data-invalid={fieldState.invalid}`
- Use `aria-invalid={fieldState.invalid}` on inputs
- Error display: `{fieldState.invalid && <FieldError errors={[fieldState.error]} />}`

### Component File Location

- Admin forms: `app/(protected)/admin/<feature>/_components/<feature>-form.tsx`

## Styling

- Tailwind CSS 4 for all styling
- Use `cn()` utility from `@/lib/utils` to merge classes
- No inline styles
- Mobile-first approach
- Use design tokens from `04-design-system.md`

## Client Forms

Standard pattern for `'use client'` forms using react-hook-form + Zod + server actions.

> For server action validation flow, see `06-backend-conventions.md`

### File Locations

```
lib/schemas/<feature>-schema.ts   ← Zod schema + types + FormState
actions/<feature>-actions.ts ← 'use server' actions (root-level)
app/(protected)/admin/<feature>/_components/<feature>-form.tsx
```

### Schema (`lib/schemas/<feature>-schema.ts`)

```ts
import { z } from 'zod';

export const <feature>FormSchema = z.object({
  field1: z.string().min(1, 'Required'),
  // ...
});

export type <Feature>FormData = z.infer<typeof <feature>FormSchema>;

export type <Feature>FormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

### Server Action (`actions/<feature>-actions.ts`)

```ts
'use server';

import { <feature>FormSchema, type <Feature>FormState } from '@/lib/schemas/<feature>-schema';
import { revalidatePath } from 'next/cache';

export async function add<Feature>(
  formData: FormData
): Promise<Feature>FormState {
  const raw = { /* extract fields from formData */ };
  const result = <feature>FormSchema.safeParse(raw);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  try {
    // DB operation via prisma
    revalidatePath('/admin/<feature>');
    return { message: 'Created successfully', success: true };
  } catch {
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```

### Client Form Component (`<feature>-form.tsx`)

```tsx
'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { add<Feature> } from '@/actions/<feature>-actions';
import { showFormError } from '@/lib/utils/toast-utils';
import { <feature>FormSchema, type <Feature>FormData } from '@/lib/schemas/<feature>-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';

interface <Feature>FormProps {
  onSuccess?: () => void;
}

export function <Feature>Form({ onSuccess }: <Feature>FormProps) {
  const { handleSubmit, control, setError } = useForm<<Feature>FormData>({
    resolver: zodResolver(<feature>FormSchema),
    defaultValues: { /* ... */ },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: <Feature>FormData) => {
    startTransition(async () => {
      const fd = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) fd.set(key, value);
      });

      const result = await add<Feature>(fd);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof <Feature>FormData, {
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
        name="field1"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Label</FieldLabel>
            <Input {...field} id={field.name} aria-invalid={fieldState.invalid} />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      {/* more fields... */}

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save'
          )}
        </Button>
      </div>
    </form>
  );
}
```

### Error Handling Rules

- **Form-level error** → `showFormError(result.errors.form.join(' '))`
- **Per-field server error** → `setError(field, { message, type: 'server' })`
- **Client validation** → `FieldError` component inside `Field`
- **Always wrap** DB operations in try/catch returning `{ errors: { form: [...] } }`
- **No inline styles** — use Tailwind classes
- **`disabled={isPending}`** on submit button during submission

### Edit Dialogs for Per-Card Child Entities

When a card-grid UI shows a child entity (e.g. an operating-hours row inside a court card), the edit dialog should only expose the editable fields. The parent identity and discriminator fields (e.g. `courtUuid`, `dayOfWeek`) must be passed as hidden inputs — never shown as editable fields in the dialog.

```tsx
<input type="hidden" name="courtUuid" value={row.courtUuid} />
<input type="hidden" name="dayOfWeek" value={String(row.dayOfWeek)} />
```

**Rules:**
- The dialog is opened from inside the parent's context — no parent selector needed
- Use only the 3 editable fields (e.g. Closed, Open Time, Close Time) as visible inputs
- Pass identity/discriminator fields as hidden `<input>` tags
- Set dialog title to `courtName — DAY hours` to give context without showing a dropdown

## Admin List Pages

Standard structure for `app/(protected)/admin/<feature>/` pages:

```
<feature>/
├── page.tsx                     ← async server page
└── _components/
    ├── <feature>-search.tsx   ← search input
    ├── <feature>-pagination-client.tsx  ← pagination controls
    ├── add-<feature>-dialog.tsx
    ├── <feature>-actions-cell.tsx  ← row actions (edit/delete)
    └── <feature>-table-skeleton.tsx  ← loading skeleton
```

### Page Component Pattern

```tsx
import { withErrorHandling } from '@/lib/queries/errors';
import { getFeatures } from '@/lib/queries/<feature>';
import { PaginationParams, PaginatedResult } from '@/lib/types';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminFeaturesPage({ searchParams }: PageProps) {
  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const paginatedResult = await withErrorHandling(
    () => getFeatures({ page, pageSize, search }),
    'getFeatures'
  );

  const { items: features, total, totalPages } = paginatedResult;

  // render: title + AddDialog, Search, Table, PaginationClient
}
```

### Query Pattern (`lib/queries/<feature>.ts`)

```ts
import { prisma } from '@/lib/prisma';
import { PaginatedResult, PaginationParams } from '@/lib/types';

export async function getFeatures(
  params: PaginationParams
): Promise<PaginatedResult<Feature>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search ? { name: { contains: search } } : {};

  const [rows, total] = await Promise.all([
    prisma.feature.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.feature.count({ where }),
  ]);

  const items: Feature[] = rows.map((row) => ({
    id: row.uuid,
    // ...map DB fields to internal type
  }));

  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}
```

### Rules

- **Types** go in `lib/types.ts` — separate from Prisma models
- **Every query** wrapped in `withErrorHandling(operation, 'context')`
- **`Promise.all`** for parallel queries on the same page
- **`Math.min/max`** clamping on page + pageSize to prevent invalid values
- **shadcn `Table`** for list views
- **Actions** (add/edit/delete) live in `_components/`

### Card-Grid Variant (Design D)

For uniform, short rows where each parent has exactly N children (e.g. 7 operating-hours rows per court), a card grid may be used instead of a table.

```tsx
<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
  {items.map((item) => (
    <FeatureCard key={item.uuid} item={item} />
  ))}
</div>
```

**When to use:**
- Rows are short and uniform (no variable content length)
- Per-row actions are limited (edit only, no add/delete)
- Filtering/search is done in-memory on a pre-loaded grouped result

**When not to use:**
- The list is large and requires server-side pagination
- Rows have variable, multi-line content
- Add/delete actions per row are needed

### StrictMode-Safe Debounced Search

When pushing a debounced search value to the URL inside a `useEffect`, guard against pushing the same URL. React StrictMode double-invokes effects on mount, and `useSearchParams()` returns a new reference on every render, so an unguarded push would trigger repeated requests.

```tsx
useEffect(() => {
  const params = new URLSearchParams(searchParams.toString());
  if (debouncedSearch) {
    params.set('search', debouncedSearch);
  } else {
    params.delete('search');
  }
  const queryString = params.toString();
  const newUrl = queryString ? `${pathname}?${queryString}` : pathname;
  // Guard: skip if the URL has not changed
  if (
    typeof window !== 'undefined' &&
    window.location.pathname + window.location.search === newUrl
  ) {
    return;
  }
  router.push(newUrl);
}, [debouncedSearch]);
```

**Rules:**
- Always guard with the `window.location.pathname + window.location.search === newUrl` check
- Use `useDebounce(value, 500)` from `@/lib/hooks` for the delay
- Seed the local input value from `searchParams.get('search') ?? ''` on mount — do not sync the input back from URL changes (avoids `setState in effect` lint)

## Accessibility

- All form inputs have associated labels
- Use semantic HTML (button for actions, anchor for links)
- Focus states visible: `focus-visible:ring-2`
- Color contrast meets WCAG AA

## Session / User Access

When passing session user to a component prop or function argument, always extract to a variable first. Never inline `session?.user ?? null` in a prop or argument.

```tsx
// Bad — inline in prop
<Navbar user={session?.user ?? null} />
<Button onClick={() => saveUser(session?.user ?? null)} />

// Good — extracted to variable first
const user = session?.user ?? null;
<Navbar user={user} />
<Button onClick={() => saveUser(user)} />
```

**Why:**
- Easier to read and scan
- Simpler to debug (log the variable before use)
- Can add explicit typing if needed
