# Phase 1 Explore: Edit Operating Hours Dialog Empty Time Inputs

## Bug Summary

The `toTimeString` helper in `edit-operating-hours-dialog.tsx` calls `new Date(v)` on already-formatted `"HH:mm"` strings (e.g. `"06:00"`), producing an Invalid Date whose `getHours()`/`getMinutes()` return `NaN`, so the function returns `"NaN:NaN"` which `<input type="time">` rejects, leaving the input empty.

---

## Bug Site

**File:** `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx`  
**Line:** 63

```tsx
// Line 57-69
const toTimeString = (v: string | Date): string => {
  let d: Date;
  if (v instanceof Date) {
    d = v;
  } else if (typeof v === 'string') {
    // Could be "HH:mm" or an ISO string like "1970-01-01T06:00:00.000Z"
    d = new Date(v);   // <-- BUG: new Date("06:00") is Invalid Date
  } else {
    return '00:00';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;  // NaN:NaN
};
```

---

## Data Flow: DTO → Dialog defaultValues

1. **Prisma** (`prisma/schema.prisma` line 83-84): `openTime DateTime @db.Time` and `closeTime DateTime @db.Time` are stored as JS `Date` objects with the date portion set to `"1970-01-01"`.

2. **DTO mapping** (`lib/queries/operating-hours.ts` line 48-49): `formatTimeOfDay(oh.openTime)` and `formatTimeOfDay(oh.closeTime)` are called, producing `"HH:mm"` strings (e.g. `"06:00"`).

3. **formatTimeOfDay** (`data/dto-helpers.ts` line 23-29): Uses `getUTCHours`/`getUTCMinutes` on the JS Date to produce a timezone-independent `"HH:mm"` string and returns it directly.

4. **Page** (`app/(protected)/admin/operating-hours/page.tsx`): Passes `OperatingHoursDTO` items (with `openTime: string` and `closeTime: string`) to `OperatingHoursActionsCell`.

5. **Cell** (`operating-hours-actions-cell.tsx` line 35-40): Forwards the entire `operatingHour: OperatingHoursDTO` object to `EditOperatingHoursDialog` as a prop.

6. **Dialog props** (`edit-operating-hours-dialog.tsx` line 35-40): Receives `operatingHour.openTime` and `operatingHour.closeTime` as `"HH:mm"` strings.

7. **defaultValues** (`edit-operating-hours-dialog.tsx` line 77-78): Calls `toTimeString(operatingHour.openTime)` and `toTimeString(operatingHour.closeTime)`. Since these are already `"HH:mm"` strings, `new Date("06:00")` creates an Invalid Date → `d.getHours()` is `NaN` → returns `"NaN:NaN"` → `<input type="time" value="NaN:NaN" />` renders as empty.

---

## Concrete Fix Recommendation

In `toTimeString` (`edit-operating-hours-dialog.tsx` line 61-63), add a check to return plain `"HH:mm"` strings as-is before attempting `new Date(v)`:

```tsx
} else if (typeof v === 'string') {
  // Already a "HH:mm" string — return directly
  if (/^\d{2}:\d{2}$/.test(v)) return v;
  d = new Date(v);  // fallback for ISO strings
}
```

This ensures the existing `"HH:mm"` strings from the DTO pass through unchanged, while ISO strings still receive the existing `new Date(v)` parsing path.
