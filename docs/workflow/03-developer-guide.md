# Developer Guide

## Local Setup

```bash
npm install
npm run dev
```

## Development Workflow

1. Create a branch for each feature/fix
2. Write code following project conventions
3. Run tests before committing
4. Submit PR for review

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
