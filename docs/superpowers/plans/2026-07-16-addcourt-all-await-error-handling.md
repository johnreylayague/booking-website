# addCourt All Await Error Handling Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wrap all `await` calls in `addCourt` with error handling.

**Architecture:** The current try-catch only covers `prisma.court.create`. The better approach is to wrap the entire function body (after schema validation) in a single try-catch, so all database operations (`sportType.findUnique`, `venue.findUnique`, `court.create`) are protected. Remove the nested try-catch around `court.create` since the outer catch will handle it.

**Tech Stack:** TypeScript, Prisma, Next.js Server Actions

---

### Task 1: Wrap all awaits in addCourt with single try-catch

**Files:**
- Modify: `lib/actions/court-actions.ts:40-125`

- [ ] **Step 1: Replace nested try-catch with function-level try-catch**

Replace the current code (lines 59-124):

```typescript
  const data = result.data;

  const sportTypeDbRecord = await prisma.sportType.findUnique({
    where: { uuid: data.sportTypeUuid },
  });
  if (!sportTypeDbRecord) {
    return { errors: { sportTypeUuid: ['Sport type not found'] } };
  }
  const sportTypeId = sportTypeDbRecord.id;

  const venueDbRecord = await prisma.venue.findUnique({
    where: { uuid: data.venueUuid },
  });
  if (!venueDbRecord) {
    return { errors: { venueUuid: ['Venue not found'] } };
  }
  const venueId = venueDbRecord.id;

  const pricePerHour = parseFloat(data.pricePerHour);
  const images = data.images ? data.images.split(',').map((s) => s.trim()) : [];
  const amenities = data.amenities
    ? data.amenities.split(',').map((s) => s.trim())
    : [];
  const rules = data.rules ? data.rules.split(',').map((s) => s.trim()) : [];

  const operatingHours = [
    { dayOfWeek: 0, openTime: '08:00', closeTime: '20:00', closed: true },
    { dayOfWeek: 1, openTime: '06:00', closeTime: '22:00', closed: false },
    { dayOfWeek: 2, openTime: '06:00', closeTime: '22:00', closed: false },
    { dayOfWeek: 3, openTime: '06:00', closeTime: '22:00', closed: false },
    { dayOfWeek: 4, openTime: '06:00', closeTime: '22:00', closed: false },
    { dayOfWeek: 5, openTime: '06:00', closeTime: '22:00', closed: false },
    { dayOfWeek: 6, openTime: '06:00', closeTime: '22:00', closed: false },
  ];

  try {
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
  } catch (error) {
    console.error('Failed to create court:', error);
    return { errors: { form: ['Failed to create court. Please try again.'] } };
  }

  revalidatePath('/admin/courts');
  revalidatePath('/');

  return { message: 'Court created successfully', success: true };
}
```

With:

```typescript
  const data = result.data;

  try {
    const sportTypeDbRecord = await prisma.sportType.findUnique({
      where: { uuid: data.sportTypeUuid },
    });
    if (!sportTypeDbRecord) {
      return { errors: { sportTypeUuid: ['Sport type not found'] } };
    }
    const sportTypeId = sportTypeDbRecord.id;

    const venueDbRecord = await prisma.venue.findUnique({
      where: { uuid: data.venueUuid },
    });
    if (!venueDbRecord) {
      return { errors: { venueUuid: ['Venue not found'] } };
    }
    const venueId = venueDbRecord.id;

    const pricePerHour = parseFloat(data.pricePerHour);
    const images = data.images ? data.images.split(',').map((s) => s.trim()) : [];
    const amenities = data.amenities
      ? data.amenities.split(',').map((s) => s.trim())
      : [];
    const rules = data.rules ? data.rules.split(',').map((s) => s.trim()) : [];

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
    revalidatePath('/');

    return { message: 'Court created successfully', success: true };
  } catch (error) {
    console.error('Court operation failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```
