# Blocked Slots Timezone Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix timezone mismatch when storing and retrieving blocked slots so dates match correctly between frontend and database.

**Architecture:** Change date parsing in `createBlockedSlotDTO` and `deleteBlockedSlotDTO` to use local date parsing instead of UTC. Remove timezone offset conversion in `getBlockedSlotsDTO`.

**Tech Stack:** Next.js, Prisma, MySQL

---

## File Map

- Modify: `data/availability-dto.ts` — contains `getBlockedSlotsDTO`, `createBlockedSlotDTO`, `deleteBlockedSlotDTO`

---

## Tasks

### Task 1: Fix `createBlockedSlotDTO` date parsing

**Files:**
- Modify: `data/availability-dto.ts:71-88`

- [ ] **Step 1: Change date parsing from UTC to local**

```typescript
// BEFORE (line 82-84):
const [year, month, day] = dateStr.split('-').map(Number);
const date = new Date(Date.UTC(year, month - 1, day));

// AFTER:
const [year, month, day] = dateStr.split('-').map(Number);
const date = new Date(`${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
```

- [ ] **Step 2: Remove console.log debug statements**

Remove lines 78-80 (console.log statements for courtId, dateStr, timeStr).

- [ ] **Step 3: Verify the file compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add data/availability-dto.ts
git commit -m "fix: parse date as local in createBlockedSlotDTO"
```

---

### Task 2: Fix `deleteBlockedSlotDTO` date parsing

**Files:**
- Modify: `data/availability-dto.ts:93-112`

- [ ] **Step 1: Change date parsing from UTC to local**

```typescript
// BEFORE (line 97-99):
const [year, month, day] = dateStr.split('-').map(Number);
const date = new Date(Date.UTC(year, month - 1, day));

// AFTER:
const [year, month, day] = dateStr.split('-').map(Number);
const date = new Date(`${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
```

- [ ] **Step 2: Verify the file compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add data/availability-dto.ts
git commit -m "fix: parse date as local in deleteBlockedSlotDTO"
```

---

### Task 3: Fix `getBlockedSlotsDTO` timezone conversion

**Files:**
- Modify: `data/availability-dto.ts:33-69`

- [ ] **Step 1: Remove timezone offset conversion in filter**

```typescript
// BEFORE (line 48-58):
return blockedSlots
  .filter((slot) => {
    // Convert to local date string for comparison
    const localDate = new Date(slot.date.getTime() + slot.date.getTimezoneOffset() * 60000);
    console.log(`=---------------------=`)
    console.log(localDate.toISOString().split('T')[0]);
    console.log(dateStr);
    console.log(slot.date);
    console.log(`=---------------------=`)
    return localDate.toISOString().split('T')[0] === dateStr;
  })

// AFTER:
return blockedSlots
  .filter((slot) => {
    return slot.date.toISOString().split('T')[0] === dateStr;
  })
```

- [ ] **Step 2: Remove timezone offset conversion in map**

```typescript
// BEFORE (line 59-60):
const localDate = new Date(slot.date.getTime() + slot.date.getTimezoneOffset() * 60000);
return {
  id: slot.id,
  courtId: slot.courtId,
  date: localDate.toISOString().split('T')[0],
  time: slot.time.toISOString().slice(11, 16),
  reason: slot.reason,
};

// AFTER:
return {
  id: slot.id,
  courtId: slot.courtId,
  date: slot.date.toISOString().split('T')[0],
  time: slot.time.toISOString().slice(11, 16),
  reason: slot.reason,
};
```

- [ ] **Step 3: Verify the file compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add data/availability-dto.ts
git commit -m "fix: remove timezone offset in getBlockedSlotsDTO"
```

---

### Task 4: Manual verification

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Test blocked slot creation**

1. Navigate to `/admin/availability`
2. Select a court and date
3. Click a time slot to block it
4. Click "Save Changes"
5. Verify the slot shows strikethrough styling

- [ ] **Step 3: Test persistence after reload**

1. Reload the page
2. Verify the blocked slot still appears with strikethrough

- [ ] **Step 4: Test unblock**

1. Click a blocked slot to unblock it
2. Click "Save Changes"
3. Verify the slot no longer has strikethrough
