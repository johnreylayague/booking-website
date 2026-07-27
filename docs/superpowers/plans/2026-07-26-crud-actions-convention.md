# CRUD Actions Convention — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add CRUD server action patterns to `docs/workflow/06-backend-conventions.md` using `court-actions.ts` as the reference.

**Architecture:** Add two new sections to the existing conventions doc: "CRUD Actions" (covering add/update/delete patterns) and "Validation Flow" (step-by-step validation pipeline). No code changes — documentation only.

**Tech Stack:** Markdown

---

## File: `docs/workflow/06-backend-conventions.md`

**Modify:** `docs/workflow/06-backend-conventions.md:36` — insert new sections after the existing "Form State Shape" block (line 45)

---

### Task 1: Add CRUD Actions section

**Files:**
- Modify: `docs/workflow/06-backend-conventions.md:36-45`

- [ ] **Step 1: Read current file to confirm insertion point**

Run: `Read docs/workflow/06-backend-conventions.md`
Target: Line 45 (end of Form State Shape section, before "Zod Schemas")

- [ ] **Step 2: Insert CRUD Actions section**

After line 45, insert:

```markdown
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
```

- [ ] **Step 3: Commit**

```bash
git add docs/workflow/06-backend-conventions.md
git commit -m "docs(backend): add CRUD actions patterns to conventions"
```

---

### Task 2: Add Validation Flow section

**Files:**
- Modify: `docs/workflow/06-backend-conventions.md:36-45`

- [ ] **Step 1: Read current file to find insertion point after CRUD Actions**

Run: `Read docs/workflow/06-backend-conventions.md`
Target: After the CRUD Actions section added in Task 1

- [ ] **Step 2: Insert Validation Flow section**

After the CRUD Actions section, insert:

```markdown
## Validation Flow

Every server action follows this pipeline:

1. **Extract** — pull fields from `FormData` by key
2. **Parse** — `schema.safeParse(raw)` → return `flattenedFieldErrors` if invalid
3. **Resolve UUIDs** — look up related records by UUID → field error if not found
4. **Transform** — `parseFloat` for prices, `split(',').map(trim)` for comma-separated lists
5. **Execute** — Prisma call inside `try/catch` → `{ errors: { form: [...] } }` on failure
6. **Revalidate** — `revalidatePath('/admin/<feature>')` on success
```

- [ ] **Step 3: Add Error Handling Rules to the existing Error Handling section**

Read `docs/workflow/06-backend-conventions.md` to find the Error Handling section (around line 87).

Append this table to the Error Handling section:

```markdown
| Scenario | Return |
|----------|--------|
| Zod validation failure | `{ errors: fieldErrors }` |
| Related record not found | `{ errors: { field: ['Not found'] } }` |
| Record not found (update/delete) | `{ errors: { form: ['Not found'] } }` |
| DB error | `{ errors: { form: ['An error occurred. Please try again.'] } }` |
| Success | `{ message: '...', success: true }` |
```

- [ ] **Step 4: Commit**

```bash
git add docs/workflow/06-backend-conventions.md
git commit -m "docs(backend): add validation flow and error handling table"
```

---

### Task 3: Add Related Records Pattern

**Files:**
- Modify: `docs/workflow/06-backend-conventions.md`

- [ ] **Step 1: Read current file to find insertion point**

Run: `Read docs/workflow/06-backend-conventions.md`
Target: After the CRUD Actions section

- [ ] **Step 2: Insert Related Records Pattern section**

```markdown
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
```

- [ ] **Step 3: Commit**

```bash
git add docs/workflow/06-backend-conventions.md
git commit -m "docs(backend): add related records lookup pattern"
```
