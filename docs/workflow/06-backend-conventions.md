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

## CRUD Actions

Reference: `lib/actions/court-actions.ts`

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

  const result = courtFormSchema.safeParse(raw);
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

  const result = courtFormSchema.safeParse(raw);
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

| Scenario | Return |
|----------|--------|
| Zod validation failure | `{ errors: fieldErrors }` |
| Related record not found | `{ errors: { field: ['Not found'] } }` |
| Record not found (update/delete) | `{ errors: { form: ['Not found'] } }` |
| DB error | `{ errors: { form: ['An error occurred. Please try again.'] } }` |
| Success | `{ message: '...', success: true }` |
