# Court Forms: useActionState Refactor

## Overview

Refactor `add-court-form.tsx` and `edit-court-dialog.tsx` to use React's `useActionState` with server-side Zod validation, replacing the current `react-hook-form` approach.

## Goal

Align court forms with Next.js native patterns — native `<form action>` with server-side validation, removing `react-hook-form` dependency from these components.

## Changes

### 1. Server Actions (`lib/actions/court-actions.ts`)

Update function signatures to accept `prevState` as first parameter:

```ts
// Before
export async function addCourt(formData: FormData)

// After
export async function addCourt(
  prevState: CourtFormState,
  formData: FormData
): Promise<CourtFormState>
```

State shape:
```ts
type CourtFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

Return errors on validation failure, return `{ message, success: true }` on success.

### 2. Add Court Form (`app/admin/courts/_components/add-court-form.tsx`)

- Remove `react-hook-form` (`useForm`, `Controller`, `zodResolver`)
- Import `useActionState` from `react`
- Use native `<form action={formAction}>`
- Display `state.errors` inline per field
- Display `state.message` via `aria-live`
- Disable button when `pending`

### 3. Edit Court Dialog (`app/admin/courts/_components/edit-court-dialog.tsx`)

- Same refactor as add form
- Use `bind` to pass `courtUuid` to `updateCourt`:

```ts
const updateWithId = updateCourt.bind(null, courtUuid);
<form action={updateWithId}>
```

- `onOpenChange(false)` after successful update handled by checking `state.success`

### 4. Submit Button (`submit-button.tsx`)

Can be removed — `pending` from `useActionState` replaces `useFormStatus` pattern.

## Files Changed

| File | Action |
|------|--------|
| `lib/actions/court-actions.ts` | Modify |
| `app/admin/courts/_components/add-court-form.tsx` | Modify |
| `app/admin/courts/_components/edit-court-dialog.tsx` | Modify |
| `app/admin/courts/_components/submit-button.tsx` | Delete |

## Verification

- Dev server running on port 3000
- Add court form submits and shows validation errors
- Edit court dialog opens, submits, and closes on success
- No console errors
