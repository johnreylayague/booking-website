# Server Action Client Flow

## Overview

Two halves of communication between client and server:

1. **Client → Server (input)** — RHF form state sent to a `'use server'` action as a typed object
2. **Server → Client (result)** — A discriminated union returned from the action, narrowed on the client by `type`

Both sides use typed contracts. The schema file in `lib/schemas/` is the single source of truth — `z.infer` derives the input types, the action returns the result type, the client narrows on `type`.

This pattern is used by `addCourt`, `bookCourt`, and all RBAC admin CRUD actions. Follow it when adding any new form that mutates server-side state.

---

## 1. Shared types — `lib/schemas/<feature>-schema.ts`

```ts
import { z } from 'zod';
import { ActionResult } from '@/lib/utils/action-result';

// # 1. RHF input schema (client-side validation via zodResolver)
export const bookingFormSchema = z.object({
  date: z.date({ message: 'Please select a date' }).optional(),
  paymentMethod: z.enum(
    { GCASH: 'GCASH', MAYA: 'MAYA', CARD: 'CARD' },
    { message: 'Please select a payment method' }
  ),
});
export type BookingFormData = z.infer<typeof bookingFormSchema>;

// # 2. Server-side action input schema (parsed by the action via safeParse)
export const bookCourtSchema = z.object({
  courtDbId: z.number({ message: 'Invalid court' }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Invalid date format' }),
  paymentMethod: z.enum({ GCASH: 'GCASH', MAYA: 'MAYA', CARD: 'CARD' }),
});

// # 3. Field-error shape — one entry per schema key
export type BookCourtErrors = {
  [K in keyof z.infer<typeof bookCourtSchema>]?: string[];
};

// # 4. Discriminated union result type — every branch has a 'type' + payload
export type BookCourtFormState =
  | { type: typeof ActionResult.SUCCESS; booking: { referenceNumber: string } }
  | { type: typeof ActionResult.VALIDATION; message: string; errors: BookCourtErrors }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };
```

**Path:** `lib/schemas/<feature>-schema.ts`

---

## 2. Server action — `actions/<feature>-actions.ts`

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import { bookCourtSchema, BookCourtFormState } from '@/lib/schemas/booking-schema';
import { createBookingForUser } from '@/services/booking-service';

export async function bookCourt(data: {
  courtDbId: number;
  date: string;
  // ...etc, full inline shape
}): Promise<BookCourtFormState> {
  // # Step 1: validate input. Return VALIDATION branch — never throw.
  const parsed = bookCourtSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  // # Step 2: call the service inside try/catch.
  try {
    const booking = await createBookingForUser(parsed.data);
    revalidatePath('/bookings');
    return {
      type: ActionResult.SUCCESS,
      booking: { referenceNumber: booking.referenceNumber },
    };
  } catch (error) {
    // # Step 3: catch expected error classes (server-side; instanceof works here).
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Please log in to continue' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: error.message };
    }
    // # Step 4: log + return generic UNEXPECTED. Don't re-throw.
    console.error('bookCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}
```

### Why this works across the boundary

- **Return values** survive serialization as plain JSON objects — TS narrows them by `type`
- **Thrown errors** become plain `Error` with only `message` + `digest`; `instanceof` and custom fields are lost

**Path:** `actions/<feature>-actions.ts`

---

## 3. Client handler — `components/shared/<feature>-form.tsx`

```ts
'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { showErrorToast, showFormError } from '@/lib/utils/toast-utils';
import { bookCourt } from '@/actions/booking-actions';
import { bookingFormSchema, type BookingFormData } from '@/lib/schemas/booking-schema';

const onSubmit = handleSubmit(async (data: BookingFormData) => {
  // # Outer try/catch — last-resort for browser/network errors (not from the action).
  try {
    const result = await bookCourt(data);

    // # Guard-style if (not switch) — project style, see CLAUDE.md.
    if (result.type === 'success') {
      setReferenceNumber(result.booking.referenceNumber);
      setStep('confirmation');
      return;
    }

    if (result.type === 'validation') {
      showFormError(result.message);
      Object.entries(result.errors).forEach(([field, messages]) => {
        // # setError for fields with FieldError UI; showErrorToast for fields without UI.
        if (field === 'paymentMethod') {
          setError('paymentMethod', { message: messages.join(' '), type: 'server' });
        } else if (field === 'date' || field === 'slot') {
          showErrorToast(`${field}: ${messages.join(' ')}`);
        }
      });
      return;
    }

    if (result.type === 'unauthorized') {
      // # Reuse existing AlertDialog. Do NOT auto-redirect.
      setLoginRequiredOpen(true);
      return;
    }

    if (result.type === 'forbidden') {
      showErrorToast(result.message);
      router.push('/forbidden');
      return;
    }

    if (result.type === 'unexpected') {
      showErrorToast(result.message);
      return;
    }
  } catch (error) {
    // # Reaches here only for client-side failures (network drop, browser crash).
    showErrorToast(error instanceof Error ? error.message : 'Action failed. Please try again.');
  }
});
```

### Branch map

| `result.type` | Client action |
|---|---|
| `success` | Set reference data, advance UI step |
| `validation` | `showFormError(message)`, then `setError` per field with UI / `showErrorToast` per field without UI |
| `unauthorized` | Open existing `AlertDialog` (Login/Cancel) — **do not auto-redirect** |
| `forbidden` | `showErrorToast(message)` only — server logs detailed reason; do not auto-redirect |
| `unexpected` | `showErrorToast(message)` |

**Path:** `components/shared/<feature>-form.tsx`

---

## 4. Anti-patterns — what NOT to do

- **Don't `throw new Error()` from the action** for known failure modes. Class info is lost across the boundary; the client sees a plain `Error`.
- **Don't `instanceof` thrown errors on the client** — Next.js reconstructs them as plain `Error` in `catch`.
- **Don't auto-redirect on `unauthorized`** — the user is mid-flow; reuse the existing `AlertDialog`.
- **Don't skip the outer `try/catch`** — needed for browser/network failures (the action won't catch them).
- **Don't import `sonner`'s `toast` directly** — use `showErrorToast` / `showFormError` from `@/lib/utils/toast-utils`.
- **Don't fabricate return shapes** instead of catching errors — keep the action's branches truthful; throw real error classes (e.g. `throw new UnauthorizedError()`).

---

## 5. Reference example

| File | Role |
|---|---|
| `actions/booking-actions.ts` | Server action with all 5 branches |
| `components/shared/booking-panel-client.tsx` | Client with guard-style handling + AlertDialog reuse |
| `lib/schemas/booking-schema.ts` | Schema + `BookCourtFormState` discriminated union |
| `lib/utils/action-result.ts` | `ActionResult` constant + `ActionResultType` |
| `lib/errors.ts` | `UnauthorizedError`, `ForbiddenError` classes |

---

## 6. Related

- **RBAC admin CRUD** uses a different convention — `RbacFormState` is `{ success: false, errors: {...} } | { success: true, message: string }` shaped per `actions/rbac/action-utils.ts`. Read the action's existing return shape before adding CRUD.
- **`useActionState` hook** (React 19) is **not** used — the project calls server actions directly with `await` and `try/catch`.
