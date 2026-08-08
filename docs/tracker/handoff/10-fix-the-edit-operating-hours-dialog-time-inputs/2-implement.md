# Phase 2 — Implement: Fix Edit Operating Hours Dialog Time Input Pre-fill Bug

## What was done

Replaced the `toTimeString` helper in `edit-operating-hours-dialog.tsx` (lines 53-69) with a UTC-safe version.

### Root cause

`new Date("06:00")` is parsed as "January 6th, 1970 00:00 local time" in browsers, which often results in an Invalid Date or wrong hour when the time zone offset shifts the date. This produced `NaN:NaN`, which `<input type="time">` rendered as empty.

### The fix

`toTimeString` now checks for `HH:mm` strings first using a regex (`/^\d{2}:\d{2}$/`) and returns them unchanged — because the DTO already returns properly formatted time-of-day strings via `formatTimeOfDay`. ISO strings from RSC serialization (e.g. `"1970-01-01T06:00:00.000Z"`) are parsed with `getUTCHours`/`getUTCMinutes` to avoid TZ offset shifts. Raw `Date` objects are handled defensively via `getHours`/`getMinutes`.

## File changed

- `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx`

## Verification

`npx tsc --noEmit` — zero type errors in the edited file. (Pre-existing errors in `lib/mock-data.ts` are unrelated to this change.)
