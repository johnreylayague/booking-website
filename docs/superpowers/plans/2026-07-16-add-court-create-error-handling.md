# Add Court Create Error Handling Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wrap `prisma.court.create` in `addCourt` with try-catch and return a generic error message if it fails.

**Architecture:** Add a try-catch around the database create operation. On catch, return `{ errors: { form: ['Failed to create court. Please try again.'] } }` to match the existing `CourtFormState` shape.

**Tech Stack:** TypeScript, Prisma, Next.js Server Actions

---

### Task 1: Add try-catch around prisma.court.create

**Files:**
- Modify: `lib/actions/court-actions.ts:91-111`

- [ ] **Step 1: Wrap prisma.court.create in try-catch**

Change lines 91-111 from:
```typescript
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
```

To:
```typescript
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
```
