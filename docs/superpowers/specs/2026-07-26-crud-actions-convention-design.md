# CRUD Actions Convention Design

**Date:** 2026-07-26
**Status:** Approved

## Overview

Document the standard CRUD server action patterns in `06-backend-conventions.md` using `lib/actions/court-actions.ts` as the reference implementation. All server actions follow the same shape: Zod validation → business logic → Prisma → revalidatePath.

## Action Signature

```typescript
'use server';

// No prevState — formData only
export async function add<Feature>(
  formData: FormData
): Promise<Feature>FormState;
```

## File Location

`lib/actions/<feature>-actions.ts` — one file per feature, exports all CRUD actions.

## Schema Location

`lib/schemas/<feature>-schema.ts` — Zod schema + `FormData` type + `FormState` type.

## CRUD Patterns

### Add

```typescript
export async function addCourt(formData: FormData): Promise<CourtFormState> {
  // 1. Extract raw from formData
  const raw = {
    name: formData.get('name'),
    sportTypeUuid: formData.get('sportTypeUuid'),
    venueUuid: formData.get('venueUuid'),
    // ...
  };

  // 2. Zod safeParse — return field errors on failure
  const result = courtFormSchema.safeParse(raw);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  // 3. Look up related records by UUID
  const sportType = await getSportTypeByUuid(data.sportTypeUuid);
  if (!sportType) {
    return { errors: { sportTypeUuid: ['Sport type not found'] } };
  }

  // 4. Transform data (parse strings)
  const pricePerHour = parseFloat(data.pricePerHour);
  const images = data.images ? data.images.split(',').map(s => s.trim()) : [];

  // 5. DB operation in try/catch
  try {
    await prisma.court.create({ data: { ... } });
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
  // 1. Extract + validate (same as add)

  // 2. Validate UUID exists — return field error if not
  const existing = await prisma.court.findUnique({ where: { uuid: courtUuid } });
  if (!existing) {
    return { errors: { form: ['Court not found'] } };
  }

  // 3. Transform + update
  try {
    await prisma.court.update({ where: { uuid: courtUuid }, data: { ... } });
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

1. **Extract** — pull fields from `FormData` by key
2. **Parse** — `schema.safeParse(raw)` → return `flattenedFieldErrors` if invalid
3. **Resolve UUIDs** — look up related records (venue, sportType) by UUID → field error if not found
4. **Transform** — `parseFloat`, `split(',').map(trim)` for comma-separated lists
5. **Execute** — Prisma call inside `try/catch` → `{ errors: { form: [...] } }` on failure
6. **Revalidate** — `revalidatePath('/admin/<feature>')` on success

## Error Handling Rules

| Scenario | Return |
|----------|--------|
| Zod validation failure | `{ errors: fieldErrors }` |
| Related record not found | `{ errors: { field: ['Not found'] } }` |
| Record not found (update/delete) | `{ errors: { form: ['Not found'] } }` |
| DB error | `{ errors: { form: ['An error occurred. Please try again.'] } }` |
| Success | `{ message: '...', success: true }` |

## Related Records Pattern

When an action needs a related record (e.g. venueUuid → venueId):

```typescript
// Look up by UUID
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
