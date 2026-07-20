# Rename `id` to `uuid` in VenueOption/SportTypeOption Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename `id` to `uuid` in VenueOption and SportTypeOption interfaces across the codebase for consistency with the database schema where `id` is auto-increment integer and `uuid` is the string identifier.

**Architecture:** Straightforward rename across 3 files. No architecture changes - just identifier renaming for clarity.

**Tech Stack:** TypeScript, React Hook Form, Prisma

---

## File Map

| File | Changes |
|------|---------|
| `lib/queries/court.ts` | Rename `id` to `uuid` in interfaces + map functions |
| `app/admin/courts/_components/edit-court-dialog.tsx` | Rename `.id` to `.uuid` in finds and SelectItems |
| `app/admin/courts/_components/add-court-form.tsx` | Rename `.id` to `.uuid` in finds, SelectItems, defaultValues |

---

### Task 1: Update `lib/queries/court.ts`

**Files:**
- Modify: `lib/queries/court.ts`

- [ ] **Step 1: Rename `id` to `uuid` in VenueOption interface**

```typescript
export interface VenueOption {
  uuid: string;  // was: id: string
  dbId: number;
  name: string;
  address: string;
  location: string;
}
```

- [ ] **Step 2: Rename `id` to `uuid` in SportTypeOption interface**

```typescript
export interface SportTypeOption {
  uuid: string;  // was: id: number
  name: string;
}
```

- [ ] **Step 3: Update getVenues() map to use `uuid`**

```typescript
return venues.map(({ uuid, id, name, address, location }) => ({
  uuid,       // was: id
  dbId: id,   // new field for database id
  name,
  address,
  location,
}));
```

- [ ] **Step 4: Update getSportTypes() map to use `uuid`**

```typescript
return sportTypes.map(({ uuid, name }) => ({
  uuid,  // was: id
  name,
}));
```


---

### Task 2: Update `edit-court-dialog.tsx`

**Files:**
- Modify: `app/admin/courts/_components/edit-court-dialog.tsx:66-69`
- Modify: `app/admin/courts/_components/edit-court-dialog.tsx:120`
- Modify: `app/admin/courts/_components/edit-court-dialog.tsx:153`

- [ ] **Step 1: Update venue find to use `.uuid`**

```typescript
const selectedVenue = venues.find((v) => v.uuid === data.venueId);
```

- [ ] **Step 2: Update SelectItem for sportType to use `.uuid`**

```tsx
<SelectItem key={sport.uuid} value={sport.uuid}>
  {sport.name}
</SelectItem>
```

- [ ] **Step 3: Update SelectItem for venue to use `.uuid`**

```tsx
<SelectItem key={venue.uuid} value={venue.uuid}>
  {venue.name}
</SelectItem>
```


---

### Task 3: Update `add-court-form.tsx`

**Files:**
- Modify: `app/admin/courts/_components/add-court-form.tsx:38-39`
- Modify: `app/admin/courts/_components/add-court-form.tsx:56`
- Modify: `app/admin/courts/_components/add-court-form.tsx:100`
- Modify: `app/admin/courts/_components/add-court-form.tsx:128`

- [ ] **Step 1: Update defaultValues for sportTypeId and venueId**

```typescript
defaultValues: {
  name: '',
  sportTypeId: sportTypes[0]?.uuid || '',      // was: .id.toString()
  venueId: venues[0]?.uuid || '',              // was: .id
  // ...
},
```

- [ ] **Step 2: Update venue find to use `.uuid`**

```typescript
const selectedVenue = venues.find((v) => v.uuid === data.venueId);
```

- [ ] **Step 3: Update SelectItem for sportType to use `.uuid`**

```tsx
<SelectItem key={sport.uuid} value={sport.uuid}>
  {sport.name}
</SelectItem>
```

- [ ] **Step 4: Update SelectItem for venue to use `.uuid`**

```tsx
<SelectItem key={venue.uuid} value={venue.uuid}>
  {venue.name}
</SelectItem>
```


---

## Verification

1. Run dev server: `npm run dev`
2. Navigate to `/admin/courts`
3. Click "Add Court" - verify sport and venue dropdowns show names (not ids) as selected values
4. Click edit on an existing court - verify sport and venue show correct current selections by name
5. Submit both add and edit forms - verify courts are created/updated correctly in database
