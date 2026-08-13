# Backend Conventions

## Server Actions

### File Structure

- Location: `actions/[feature]-actions.ts` (root-level)
- Each action is a named export: `export async function actionName(...)`
- Mark with `'use server'` at the top

### Action Pattern

```typescript
'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';

export async function <feature>Action(
  formData: FormData
): Promise<<Feature>FormState> {
  // 1. Parse form data
  const rawData = Object.fromEntries(formData);

  // 2. Validate with Zod
  const result = <feature>FormSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  // 3. Execute business logic / DB operation
  // ... Prisma calls, etc.

  // 4. Revalidate and return
  revalidatePath('/admin/<feature>');
  return { message: 'Success', success: true };
}
```

### Form State Shape

```typescript
type <Feature>FormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

## CRUD Actions

Reference: `actions/court-actions.ts`

> For client form implementation, see `05-frontend-conventions.md`

### Add

```typescript
export async function addCourt(formData: FormData): Promise<CourtFormState> {
  const raw = {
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

  const result = <feature>FormSchema.safeParse(raw);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  const sportType = await getSportTypeByUuid(data.sportTypeUuid);
  if (!sportType) {
    return { errors: { sportTypeUuid: ['Sport type not found'] } };
  }

  const venue = await getVenueByUuid(data.venueUuid);
  if (!venue) {
    return { errors: { venueUuid: ['Venue not found'] } };
  }

  const pricePerHour = parseFloat(data.pricePerHour);
  const images = data.images ? data.images.split(',').map(s => s.trim()) : [];
  const amenities = data.amenities ? data.amenities.split(',').map(s => s.trim()) : [];
  const rules = data.rules ? data.rules.split(',').map(s => s.trim()) : [];

  try {
    await prisma.court.create({ data: { name: data.name, sportTypeId: sportType.id, venueId: venue.id, description: data.description, pricePerHour, images, amenities, rules, location: data.location } });
    revalidatePath('/admin/courts');
    return { message: 'Court created successfully', success: true };
  } catch (error) {
    console.error('Court operation failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```

### Update

```typescript
export async function updateCourt(
  courtUuid: string,
  formData: FormData
): Promise<CourtFormState> {
  const raw = {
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

  const result = <feature>FormSchema.safeParse(raw);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  const sportType = await getSportTypeByUuid(data.sportTypeUuid);
  if (!sportType) {
    return { errors: { sportTypeUuid: ['Sport type not found'] } };
  }

  const venue = await getVenueByUuid(data.venueUuid);
  if (!venue) {
    return { errors: { venueUuid: ['Venue not found'] } };
  }

  try {
    await prisma.court.update({
      where: { uuid: courtUuid },
      data: {
        name: data.name,
        sportTypeId: sportType.id,
        venueId: venue.id,
        description: data.description,
        pricePerHour,
        images,
        amenities,
        rules,
        location: data.location,
      },
    });
    revalidatePath('/admin/courts');
    return { message: 'Court updated successfully', success: true };
  } catch {
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```

### Delete

```typescript
export async function deleteCourt(
  courtUuid: string
): Promise<{ success: true }> {
  await prisma.court.delete({ where: { uuid: courtUuid } });
  revalidatePath('/admin/courts');
  return { success: true };
}
```

## Validation Flow

Every server action follows this pipeline:

1. **Extract** — pull fields from `FormData` by key
2. **Parse** — `schema.safeParse(raw)` → return `flattenedFieldErrors` if invalid
3. **Resolve UUIDs** — look up related records by UUID → field error if not found
4. **Transform** — `parseFloat` for prices, `split(',').map(trim)` for comma-separated lists
5. **Execute** — Prisma call inside `try/catch` → `{ errors: { form: [...] } }` on failure
6. **Revalidate** — `revalidatePath('/admin/<feature>')` on success

## Related Records Pattern

When an action needs a related record (e.g. venueUuid → venueId):

```typescript
const venue = await getVenueByUuid(data.venueUuid);
if (!venue) {
  return { errors: { venueUuid: ['Venue not found'] } };
}
const venueId = venue.id;
```

Helper functions in `lib/queries/<feature>.ts`:

```typescript
export async function getVenueByUuid(uuid: string) {
  return prisma.venue.findUnique({ where: { uuid } });
}
```

## Zod Schemas

### File Structure

- Location: `lib/schemas/[feature]-schema.ts`
- Named export for each schema: `export const <feature>FormSchema = z.object({...})`
- Type inference: `export type <Feature>FormData = z.infer<typeof <feature>FormSchema>`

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

**Error flattening:** Use `z.flattenError(result.error).fieldErrors` to convert Zod errors to the `Record<string, string[]>` format.

## Atomic Nested Creation

When a parent entity must always have N required child rows at creation time, create them atomically with nested `create` inside the parent `create` call. Do not use a separate `$transaction`.

```typescript
const court = await prisma.court.create({
  data: {
    name: data.name,
    // ...other parent fields
    operatingHours: {
      create: [
        { dayOfWeek: 0, openTime: ..., closeTime: ..., closed: false },
        // ...all N children
      ],
    },
  },
  include: { operatingHours: true },
});

// Assert the expected count — fail fast if the DB constraint is wrong
if (court.operatingHours.length !== 7) throw new Error('expected 7 operating hours rows');
```

**Rules:**
- Use nested `create: [...]` inside `prisma.parent.create`, not a separate transaction
- Assert child count immediately after create with `if (count !== N) throw`
- Include children in the `include` so the assertion can run without a second query

## Database (Prisma)

- Queries go in `lib/queries/[feature].ts`
- Use Prisma client from `lib/prisma.ts`
- Never expose Prisma models directly — transform to types first
- Always handle `NotFoundError` / `PrismaClientKnownRequestError`

## In-Code Invariant Backfill

When a parent must always have exactly N children (e.g. 7 operating hours rows per court), use an idempotent backfill function that runs on page load. It fills missing rows with defaults and is a no-op once all invariants are satisfied.

```typescript
// data/<feature>-invariant.ts
export async function ensureInvariant(): Promise<void> {
  const parents = await prisma.parent.findMany({ select: { id: true } });
  for (const parent of parents) {
    const existing = await prisma.child.findMany({
      where: { parentId: parent.id },
      select: { dayOfWeek: true }, // or relevant discriminator
    });
    const existingKeys = new Set(existing.map(e => e.dayOfWeek));
    const missing = ALL_KEYS.filter(k => !existingKeys.has(k));
    if (missing.length > 0) {
      await prisma.child.createMany({
        data: missing.map(key => ({ parentId: parent.id, key, ...DEFAULTS })),
      });
    }
  }
}
```

**Rules:**
- No try/catch inside the function — errors propagate to the caller
- The page decides whether to wrap with `withErrorHandling` or call directly
- Call it `await ensureInvariant()` before fetching the data on the page
- Keep it in `data/<feature>-invariant.ts`
- It is idempotent — safe to call on every page load

## Error Handling

- Server errors: return `{ errors: { field: ['message'] } }`
- Not found: return `{ errors: { form: ['Not found'] } }`
- Use `showFormError()` from `lib/utils/toast-utils` for client-side toasts
- Use `showSuccessToast()` from `@/lib/utils/toast-utils` for success messages

| Scenario | Return |
|----------|--------|
| Zod validation failure | `{ errors: fieldErrors }` |
| Related record not found | `{ errors: { field: ['Not found'] } }` |
| Record not found (update/delete) | `{ errors: { form: ['Not found'] } }` |
| DB error | `{ errors: { form: ['An error occurred. Please try again.'] } }` |
| Success | `{ message: '...', success: true }` |
