# Workflow Docs Reorganization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename docs/workflow/ files with proper numbered prefixes, remove obsolete files, and merge duplicate design docs.

**Architecture:** Simple file rename/delete/merge operation — no code changes. All work in docs/workflow/.

**Tech Stack:** Git, filesystem operations.

---

## File Map

### New filenames

| New Path | Source |
|---|---|
| `docs/workflow/01-architecture.md` | `docs/workflow/02-architecture.md` |
| `docs/workflow/02-prd.md` | `docs/workflow/01-prd.md` |
| `docs/workflow/03-developer-guide.md` | `docs/workflow/03-dev-guide.md` (expanded) |
| `docs/workflow/04-design-system.md` | `docs/workflow/04-design-spec.md` + `docs/workflow/08-design-system.md` (merged) |
| `docs/workflow/05-frontend-conventions.md` | `docs/workflow/12-frontend-ui-rules.md` (expanded) |
| `docs/workflow/06-backend-conventions.md` | `docs/workflow/13-backend-security-rules.md` (expanded) |
| `docs/workflow/07-security.md` | `docs/workflow/06-security.md` |
| `docs/workflow/08-quality-report.md` | `docs/workflow/11-quality-report.md` |
| `docs/workflow/09-index.md` | `docs/workflow/00-index.md` (expanded) |

### Delete

- `docs/workflow/05-homepage-design-plan.md`
- `docs/workflow/07-refactor-summary.md`
- `docs/workflow/09-implementation-plan.md`
- `docs/workflow/10-project-audit.md`
- `docs/workflow/14-plan-redo-organization.md`

---

### Task 1: Create 01-architecture.md and 02-prd.md

- Modify: `docs/workflow/02-architecture.md` → rename to `docs/workflow/01-architecture.md`
- Modify: `docs/workflow/01-prd.md` → rename to `docs/workflow/02-prd.md`

- [ ] **Step 1: Rename 02-architecture.md to 01-architecture.md**

```bash
git mv docs/workflow/02-architecture.md docs/workflow/01-architecture.md
```

- [ ] **Step 2: Rename 01-prd.md to 02-prd.md**

```bash
git mv docs/workflow/01-prd.md docs/workflow/02-prd.md
```

- [ ] **Step 3: Commit**

```bash
git commit -m "docs: rename 01-prd and 02-architecture to proper numbering"
```

---

### Task 2: Expand 03-developer-guide.md

- Modify: `docs/workflow/03-dev-guide.md` → rename to `docs/workflow/03-developer-guide.md`
- Expand content to include: folder structure, form conventions, server action patterns, naming conventions

- [ ] **Step 1: Copy current 03-dev-guide.md to new 03-developer-guide.md and expand**

Read `docs/workflow/03-dev-guide.md`, then write expanded content to `docs/workflow/03-developer-guide.md` with additions:

**Add after existing content:**

```markdown
## Folder Structure

app/
  (main)/              # Customer-facing routes
  admin/               # Admin dashboard routes
lib/
  actions/            # Server actions (*-actions.ts)
  schemas/            # Zod validation schemas (*-schema.ts)
  queries/            # Database query functions
  utils/              # Utility modules
components/
  ui/                 # shadcn/ui components
  shared/             # App-wide shared components
  admin/              # Admin-specific components

## Form Conventions

Forms use React Hook Form + Zod + shadcn/ui Field components:

- Schema: `lib/schemas/[feature]-schema.ts` with Zod
- Component: `app/(main)/[feature]/_components/[name]-form.tsx`
- Server action: `lib/actions/[feature]-actions.ts`

### Form Component Pattern

#### Simple Form (auth/profile forms)

```typescript
'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { [name]Schema, type [Name]FormData } from '@/lib/schemas/[name]-schema';
import { [name]Action } from '@/lib/actions/[name]-actions';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function [Name]Form({
  onSuccess,
}: {
  onSuccess?: () => void;
}) {
  const { handleSubmit, control, setError } = useForm<[Name]FormData>({
    resolver: zodResolver([name]Schema),
    defaultValues: {
      email: '',
      password: '',
    },
  });
  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value != null) formData.set(key, value);
      });
      const result = await [name]Action(null, formData);
      if (result?.success) {
        onSuccess?.();
      }
      // handle result.errors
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

#### Admin Form with Select (app/admin/courts pattern)

Admin forms use Dialog + Select fields + props for data (venues, sportTypes). See `app/admin/courts/_components/add-court-form.tsx` for the reference implementation.

```typescript
'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { [name]Schema, type [Name]FormData } from '@/lib/schemas/[name]-schema';
import { [name]Action } from '@/lib/actions/[name]-actions';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2 } from 'lucide-react';

interface [Name]FormProps {
  venues: VenueOption[];        // passed from parent/page
  sportTypes: SportTypeOption[];
  onSuccess?: () => void;
}

export function [Name]Form({ venues, sportTypes, onSuccess }: [Name]FormProps) {
  const { handleSubmit, control, setError } = useForm<[Name]FormData>({
    resolver: zodResolver([name]Schema),
    defaultValues: {
      name: 'Court 1 - Basketball',
      sportTypeUuid: sportTypes[0]?.uuid ?? '',
      venueUuid: venues[0]?.uuid ?? '',
      description: 'Full-court basketball court with indoor lighting',
      pricePerHour: '50',
      images: 'https://example.com/court1.jpg',
      amenities: 'Parking, Restroom, Lighting, Water Fountain',
      rules: 'No food, No smoking, Wear athletic shoes',
      location: '',
    },
  });
  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: [Name]FormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });

      // Auto-fill location from selected venue
      if (data.venueUuid) {
        const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
        if (selectedVenue) formData.set('location', selectedVenue.address);
      }

      const result = await [name]Action(formData);

      // Handle global form errors
      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }

      // Handle field-level errors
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
      {/* Court Name */}
      <Controller
        name="name"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Court Name</FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="Court 1 - Basketball"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Sport */}
      <Controller
        name="sportTypeUuid"
        control={control}
        render={({ field, fieldState }) => {
          const selectedSport = sportTypes.find((s) => s.uuid === field.value);
          return (
            <Field orientation="vertical" data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Sport</FieldLabel>
              <Select
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
              >
                <SelectTrigger
                  id={field.name}
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue>
                    {selectedSport?.name || 'Select sport'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {sportTypes.map((sport) => (
                    <SelectItem key={sport.uuid} value={sport.uuid}>
                      {sport.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          );
        }}
      />

      {/* Venue */}
      <Controller
        name="venueUuid"
        control={control}
        render={({ field, fieldState }) => {
          const selectedVenue = venues.find((v) => v.uuid === field.value);
          return (
            <Field orientation="vertical" data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Venue</FieldLabel>
              <Select
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
              >
                <SelectTrigger
                  id={field.name}
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue>
                    {selectedVenue?.name || 'Select venue'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {venues.map((venue) => (
                    <SelectItem key={venue.uuid} value={venue.uuid}>
                      {venue.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          );
        }}
      />

      {/* Description */}
      <Controller
        name="description"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Description</FieldLabel>
            <Textarea
              {...field}
              id={field.name}
              placeholder="Court description..."
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Price per Hour */}
      <Controller
        name="pricePerHour"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Price per Hour ($)</FieldLabel>
            <Input
              {...field}
              id={field.name}
              type="number"
              min="0"
              step="0.01"
              placeholder="50.00"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Images */}
      <Controller
        name="images"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Images URL</FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Amenities */}
      <Controller
        name="amenities"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Amenities</FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="Parking, Restroom, Lighting (comma-separated)"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Rules */}
      <Controller
        name="rules"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Rules</FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="No food, No smoking (comma-separated)"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Adding...
            </>
          ) : (
            'Add Court'
          )}
        </Button>
      </div>
    </form>
  );
}
```

#### Dialog Wrapper for Admin Forms

```typescript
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

interface [Name]DialogProps {
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
}

export function [Name]Dialog({ venues, sportTypes }: [Name]DialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <PlusIcon className="size-4 mr-2" />
            Add Court
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Court</DialogTitle>
        </DialogHeader>
        <[Name]Form
          venues={venues}
          sportTypes={sportTypes}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
```

#### Edit Dialog (with existing data pre-populated)

```typescript
interface Edit[Name]DialogProps {
  [entity]: [EntityType];   // existing record for pre-populating form
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function Edit[Name]Dialog({ [entity], venues, sportTypes, open, onOpenChange }: Edit[Name]DialogProps) {
  const { handleSubmit, control } = useForm<[Name]FormData>({
    resolver: zodResolver([name]Schema),
    defaultValues: {
      name: [entity].name,
      sportTypeUuid: [entity].sportTypeUuid,
      venueUuid: [entity].venueUuid,
      // ...
    },
  });
  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });
      const result = await update[Name]Action([entity].uuid, formData);
      if (result?.success) {
        onOpenChange(false);
        return;
      }
      // handle result.errors
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit [Entity]</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {/* same fields as Add form */}
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

### Server Action Pattern

```typescript
'use server';

import { z } from 'zod';
import { [name]Schema } from '@/lib/schemas/[name]-schema';
import type { [Name]FormState } from '@/lib/schemas/[name]-schema';

export async function [name]Action(
  formData: FormData
): Promise<[Name]FormState> {
  // Use formData.get() for each field (not Object.fromEntries)
  const rawData = {
    name: formData.get('name'),
    // ... other fields
  };

  const result = [name]Schema.safeParse(rawData);

  if (!result.success) {
    // Use z.flattenError (not result.error.flatten())
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  try {
    // DB operation via Prisma
    await prisma.court.create({ data: { ... } });
    return { success: true };
  } catch (error) {
    console.error('[operation] failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```

#### Admin Court Action (from `lib/actions/court-actions.ts`)

```typescript
export async function addCourt(formData: FormData): Promise<CourtFormState> {
  const rawData = {
    name: formData.get('name'),
    sportTypeUuid: formData.get('sportTypeUuid'),
    venueUuid: formData.get('venueUuid'),
    description: formData.get('description'),
    pricePerHour: formData.get('pricePerHour'),
    images: formData.get('images'),
    amenities: formData.get('amenities'),
    rules: formData.get('rules'),
    location: formData.get('location'),
  };

  const result = courtFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  try {
    // Look up foreign key IDs from UUIDs
    const sportTypeDbRecord = await getSportTypeByUuid(data.sportTypeUuid);
    if (!sportTypeDbRecord) {
      return { errors: { sportTypeUuid: ['Sport type not found'] } };
    }
    const sportTypeId = sportTypeDbRecord.id;

    const venueDbRecord = await getVenueByUuid(data.venueUuid);
    if (!venueDbRecord) {
      return { errors: { venueUuid: ['Venue not found'] } };
    }
    const venueId = venueDbRecord.id;

    // Parse comma-separated values into arrays
    const pricePerHour = parseFloat(data.pricePerHour);
    const images = data.images
      ? data.images.split(',').map((s) => s.trim())
      : [];
    const amenities = data.amenities
      ? data.amenities.split(',').map((s) => s.trim())
      : [];
    const rules = data.rules ? data.rules.split(',').map((s) => s.trim()) : [];

    // Default operating hours (Sunday closed, weekdays 6am-10pm, Saturday 6am-10pm)
    const operatingHours = [
      { dayOfWeek: 0, openTime: '08:00', closeTime: '20:00', closed: true },
      { dayOfWeek: 1, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 2, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 3, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 4, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 5, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 6, openTime: '06:00', closeTime: '22:00', closed: false },
    ];

    await prisma.court.create({
      data: {
        name: data.name,
        sportTypeId,
        venueId,
        description: data.description,
        pricePerHour,
        images,
        amenities,
        rules,
        location: data.location,
        operatingHours: {
          create: operatingHours.map((oh) => ({
            dayOfWeek: oh.dayOfWeek,
            openTime: new Date(`1970-01-01T${oh.openTime}:00`),
            closeTime: new Date(`1970-01-01T${oh.closeTime}:00`),
            closed: oh.closed,
          })),
        },
      },
    });

    revalidatePath('/admin/courts');

    return { message: 'Court created successfully', success: true };
  } catch (error) {
    console.error('Court operation failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```

### Zod Schema Pattern

#### Simple Schema (auth/profile)

```typescript
import { z } from 'zod';

export const [name]Schema = z.object({
  email: z.string({ message: 'Required' }).email('Invalid email'),
  password: z.string({ message: 'Required' }).min(8, 'Too short'),
  name: z.string().nullish(),
});

export type [Name]FormData = z.infer<typeof [name]Schema>;

export type [Name]FormState = {
  errors?: Record<string, string[]>;
  formErrors?: string[];
  success?: boolean;
} | null;
```

#### Admin Court Schema (from `lib/schemas/court-schema.ts`)

```typescript
import { z } from 'zod';

export const courtFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  sportTypeUuid: z.string().min(1, 'Sport is required'),
  venueUuid: z.string().min(1, 'Venue is required'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  pricePerHour: z
    .string()
    .min(1, 'Price is required')
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, {
      message: 'Must be a positive number',
    }),
  images: z.string(),
  amenities: z.string(),
  rules: z.string(),
  location: z.string(),
});

export type CourtFormData = z.infer<typeof courtFormSchema>;

export type CourtFormState = {
  errors?: Record<string, string[]>;
  success?: boolean;
} | null;
```

### Admin Feature Structure (app/admin/courts/)

```
app/admin/[feature]/
  page.tsx                    # Server component — fetches data, passes to client
  loading.tsx                 # Loading skeleton
  _components/
    [name]-dialog.tsx         # Dialog wrapper (client) — opens/closes + passes props
    [name]-form.tsx           # Form component (client) — the actual form
    [name]-actions-cell.tsx   # Table row actions (edit/delete)
    [name]-search.tsx         # Search component
    [name]-pagination.tsx     # Pagination component
```

### Admin Form File Responsibilities

| File | Responsibility |
|---|---|
| `[name]-dialog.tsx` | Dialog open/close state, renders `[name]-form.tsx` |
| `[name]-form.tsx` | Form UI + submission, props: `venues`, `sportTypes`, `onSuccess` |
| `page.tsx` | Fetches `venues`, `sportTypes` via server, passes to `[name]-dialog.tsx` |

## Naming Conventions

| Item | Convention | Example |
|---|---|---|
| Server actions | `*-actions.ts` | `auth-actions.ts` |
| Zod schemas | `*-schema.ts` | `auth-schema.ts` |
| Form components | `*-form.tsx` | `login-form.tsx` |
| Form dialogs | `*-dialog.tsx` | `add-court-dialog.tsx` |
| DB queries | `*.ts` in `lib/queries/` | `lib/queries/court.ts` |
| React components | PascalCase | `LoginForm`, `CourtCard` |
| Utility functions | camelCase | `cn()`, `formatDate()` |

## Code Standards

- TypeScript strict mode always
- No `any` — use `unknown` and narrow
- No inline styles — use Tailwind classes
- No magic numbers — use named constants
- Server/client boundary: 'use server' / 'use client' directives
```

- [ ] **Step 2: Delete old 03-dev-guide.md**

```bash
git rm docs/workflow/03-dev-guide.md
```

- [ ] **Step 3: Commit**

```bash
git commit -m "docs: rename dev-guide to developer-guide and expand conventions"
```

---

### Task 3: Merge into 04-design-system.md

- Merge `docs/workflow/04-design-spec.md` and `docs/workflow/08-design-system.md` into `docs/workflow/04-design-system.md`
- Read both source files, combine their content

- [ ] **Step 1: Read both source files**

Read `docs/workflow/04-design-spec.md` and `docs/workflow/08-design-system.md`.

- [ ] **Step 2: Write merged content to 04-design-system.md**

Combine both files' content into one coherent document under `docs/workflow/04-design-system.md`.

- [ ] **Step 3: Delete old files**

```bash
git rm docs/workflow/04-design-spec.md docs/workflow/08-design-system.md
```

- [ ] **Step 4: Commit**

```bash
git commit -m "docs: merge design-spec and design-system into 04-design-system"
```

---

### Task 4: Create 05-frontend-conventions.md and 06-backend-conventions.md

- Modify: `docs/workflow/12-frontend-ui-rules.md` → rename to `docs/workflow/05-frontend-conventions.md`
- Modify: `docs/workflow/13-backend-security-rules.md` → rename to `docs/workflow/06-backend-conventions.md`
- Expand both with actual conventions content

**05-frontend-conventions.md** — rename and keep/expand content from `12-frontend-ui-rules.md`.

**06-backend-conventions.md** — rename and expand `13-backend-security-rules.md` with server action + schema patterns.

- [ ] **Step 1: Copy 12-frontend-ui-rules.md to 05-frontend-conventions.md and expand**

Read `docs/workflow/12-frontend-ui-rules.md`, write to `docs/workflow/05-frontend-conventions.md`. Replace TODO placeholders with:

```markdown
# Frontend Conventions

## Forms

See `03-developer-guide.md` for full form patterns.

### Quick Reference

- Use `Controller` from react-hook-form, NOT `form.register()`
- Wrap fields in shadcn `Field` component with `data-invalid={fieldState.invalid}`
- Use `aria-invalid={fieldState.invalid}` on inputs
- Error display: `{fieldState.invalid && <FieldError errors={[fieldState.error]} />}`

### Component File Location

- Feature forms: `app/(main)/[feature]/_components/[name]-form.tsx`
- Admin forms: `app/admin/[feature]/_components/[name]-form.tsx`

## Styling

- Tailwind CSS 4 for all styling
- Use `cn()` utility from `@/lib/utils` to merge classes
- No inline styles
- Mobile-first approach
- Use design tokens from `04-design-system.md`

## Accessibility

- All form inputs have associated labels
- Use semantic HTML (button for actions, anchor for links)
- Focus states visible: `focus-visible:ring-2`
- Color contrast meets WCAG AA
```

- [ ] **Step 2: Copy 13-backend-security-rules.md to 06-backend-conventions.md and expand**

Read `docs/workflow/13-backend-security-rules.md`, write to `docs/workflow/06-backend-conventions.md`. Replace TODO placeholders with:

```markdown
# Backend Conventions

## Server Actions

### File Structure

- Location: `lib/actions/[feature]-actions.ts`
- Each action is a named export: `export async function actionName(...)`
- Mark with `'use server'` at the top

### Action Pattern

```typescript
'use server';

export async function [name]Action(
  prevState: unknown,
  formData: FormData
): Promise<[Name]FormState> {
  // 1. Parse form data
  const rawData = Object.fromEntries(formData);

  // 2. Validate with Zod
  const result = [name]Schema.safeParse(rawData);
  if (!result.success) {
    return { errors: result.error.flatten().fieldErrors };
  }

  // 3. Execute business logic / DB operation
  // ... Prisma calls, etc.

  // 4. Return result
  return { success: true };
}
```

### Form State Shape

```typescript
type [Name]FormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

## Zod Schemas

### File Structure

- Location: `lib/schemas/[feature]-schema.ts`
- Named export for each schema: `export const [name]Schema = z.object({...})`
- Type inference: `export type [Name]FormData = z.infer<typeof [name]Schema>`

### Schema Patterns

```typescript
import { z } from 'zod';

// Required string
name: z.string({ message: 'Required' }).min(2, 'Too short')

// Email
email: z.string({ message: 'Required' }).email('Invalid email')

// Optional string
phone: z.string().nullish()

// Number from string input
price: z.string()
  .min(1, 'Required')
  .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, {
    message: 'Must be positive',
  })

// Enum
status: z.enum(['active', 'inactive'])
```

## Database (Prisma)

- Queries go in `lib/queries/[feature].ts`
- Use Prisma client from `lib/prisma.ts`
- Never expose Prisma models directly — transform to types first
- Always handle `NotFoundError` / `PrismaClientKnownRequestError`

## Error Handling

- Server errors: return `{ errors: { field: ['message'] } }`
- Not found: return `{ errors: { form: ['Not found'] } }`
- Use `showFormError()` from `lib/utils/toast-utils` for client-side toasts
- Use `showSuccessToast()` for success messages
```

- [ ] **Step 3: Delete old files**

```bash
git rm docs/workflow/12-frontend-ui-rules.md docs/workflow/13-backend-security-rules.md
```

- [ ] **Step 4: Commit**

```bash
git commit -m "docs: rename and expand frontend and backend conventions"
```

---

### Task 5: Rename remaining files

- `docs/workflow/06-security.md` → `docs/workflow/07-security.md`
- `docs/workflow/11-quality-report.md` → `docs/workflow/08-quality-report.md`
- `docs/workflow/00-index.md` → `docs/workflow/09-index.md`

- [ ] **Step 1: Rename files**

```bash
git mv docs/workflow/06-security.md docs/workflow/07-security.md
git mv docs/workflow/11-quality-report.md docs/workflow/08-quality-report.md
git mv docs/workflow/00-index.md docs/workflow/09-index.md
```

- [ ] **Step 2: Update 09-index.md content**

Read the file and expand it to be a proper overview:

```markdown
# Workflow Documentation

Overview of project documentation in `docs/workflow/`.

| # | Document | Purpose |
|---|---|---|
| 01 | [Architecture](01-architecture.md) | System structure, folder layout |
| 02 | [PRD](02-prd.md) | Product requirements |
| 03 | [Developer Guide](03-developer-guide.md) | Setup, code conventions, patterns |
| 04 | [Design System](04-design-system.md) | Design tokens, visual language |
| 05 | [Frontend Conventions](05-frontend-conventions.md) | Forms, components, UI patterns |
| 06 | [Backend Conventions](06-backend-conventions.md) | Server actions, schemas, DB |
| 07 | [Security](07-security.md) | Security rules |
| 08 | [Quality Report](08-quality-report.md) | Code quality standards |
```

- [ ] **Step 3: Commit**

```bash
git commit -m "docs: rename remaining workflow files and expand index"
```

---

### Task 6: Delete obsolete files

- [ ] **Step 1: Delete obsolete files**

```bash
git rm docs/workflow/05-homepage-design-plan.md
git rm docs/workflow/07-refactor-summary.md
git rm docs/workflow/09-implementation-plan.md
git rm docs/workflow/10-project-audit.md
git rm docs/workflow/14-plan-redo-organization.md
```

- [ ] **Step 2: Commit**

```bash
git commit -m "docs: remove obsolete workflow files"
```

---

### Task 7: Update CLAUDE.md docs folder structure

Update the `Docs Folder Structure` table in `CLAUDE.md` to reflect the new numbered workflow files.

- [ ] **Step 1: Read CLAUDE.md docs section**

Read `CLAUDE.md` lines around the `Docs Folder Structure` table.

- [ ] **Step 2: Update the `docs/workflow/` row**

Replace the `docs/workflow/` table row:

**Old:**
```markdown
| `docs/workflow/` | Project management docs (PRD, architecture, dev guide, design specs, audit reports, etc.) |
```

**New:**
```markdown
| `docs/workflow/` | Numbered doc set: architecture, prd, developer-guide, design-system, frontend-conventions, backend-conventions, security, quality-report, index |
```

- [ ] **Step 3: Commit**

```bash
git commit -m "docs: update CLAUDE.md workflow folder structure"
```

---

### Task 8: Final verification

- [ ] **Step 1: Verify final file list**

```bash
ls docs/workflow/
```

Expected output (in order):
```
01-architecture.md
02-prd.md
03-developer-guide.md
04-design-system.md
05-frontend-conventions.md
06-backend-conventions.md
07-security.md
08-quality-report.md
09-index.md
```

- [ ] **Step 2: Verify no broken internal links**

Check that `09-index.md` links match actual filenames.
