# Courts Page Component Colocation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move court-detail page-specific components from `components/shared/` into `app/(public)/courts/[id]/_components/` so the page is self-contained.

**Architecture:** The page only uses these components — no other consumer exists. They move as a unit. `ReviewBanner` and `ReviewDialog` stay in `components/shared/` because `pending-reviews-card.tsx` also uses them.

**Tech Stack:** Next.js App Router, TypeScript, React.

---

### Task 1: Move ImageGallery

**Files:**
- Create: `app/(public)/courts/[id]/_components/image-gallery.tsx`
- Delete: `components/shared/image-gallery.tsx`
- Modify: `app/(public)/courts/[id]/page.tsx`

**Interfaces:**
- Consumes: nothing
- Produces: `ImageGallery` (named export)

- [ ] **Step 1: Create image-gallery.tsx in `_components/`**

Copy `components/shared/image-gallery.tsx` verbatim to `app/(public)/courts/[id]/_components/image-gallery.tsx`.

- [ ] **Step 2: Update page.tsx import**

In `app/(public)/courts/[id]/page.tsx`, change:
```tsx
import { ImageGallery } from '@/components/shared/image-gallery';
```
to:
```tsx
import { ImageGallery } from './_components/image-gallery';
```

- [ ] **Step 3: Delete original**

Delete `components/shared/image-gallery.tsx`.

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: No errors related to ImageGallery.

- [ ] **Step 5: Commit**

```bash
git add app/\(public\)/courts/\[id\]/_components/image-gallery.tsx app/\(public\)/courts/\[id\]/page.tsx
git rm components/shared/image-gallery.tsx
git commit -m "refactor(courts): colocate ImageGallery in page _components"
```

---

### Task 2: Move ReviewCard

**Files:**
- Create: `app/(public)/courts/[id]/_components/review-card.tsx`
- Delete: `components/shared/review-card.tsx`
- Modify: `app/(public)/courts/[id]/page.tsx`

**Interfaces:**
- Consumes: `Review` type from `@/lib/types`; `formatVenueDate` from `@/lib/utils/date-format`
- Produces: `ReviewCard` (named export)

- [ ] **Step 1: Create review-card.tsx in `_components/`**

Copy `components/shared/review-card.tsx` verbatim to `app/(public)/courts/[id]/_components/review-card.tsx`.

- [ ] **Step 2: Update page.tsx import**

In `app/(public)/courts/[id]/page.tsx`, change:
```tsx
import { ReviewCard } from '@/components/shared/review-card';
```
to:
```tsx
import { ReviewCard } from './_components/review-card';
```

- [ ] **Step 3: Delete original**

Delete `components/shared/review-card.tsx`.

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: No errors related to ReviewCard.

- [ ] **Step 5: Commit**

```bash
git add app/\(public\)/courts/\[id\]/_components/review-card.tsx app/\(public\)/courts/\[id\]/page.tsx
git rm components/shared/review-card.tsx
git commit -m "refactor(courts): colocate ReviewCard in page _components"
```

---

### Task 3: Move BookingPanelClient + sub-components

`booking-panel-client.tsx` imports `CheckoutFormContent` and `BookingConfirmation` from the same `components/shared/` directory. All three must move together.

**Files:**
- Create: `app/(public)/courts/[id]/_components/booking-panel-client.tsx`
- Create: `app/(public)/courts/[id]/_components/booking-checkout-form.tsx`
- Create: `app/(public)/courts/[id]/_components/booking-confirmation.tsx`
- Delete: `components/shared/booking-panel-client.tsx`
- Delete: `components/shared/booking-checkout-form.tsx`
- Delete: `components/shared/booking-confirmation.tsx`
- Modify: `app/(public)/courts/[id]/page.tsx`

**Interfaces:**
- Consumes: `Court` type from `@/lib/types`; booking actions, form schemas, UI components, `authClient`, date-fns, `formatPeso`, `getYmdPht`, `getEndTime`
- Produces: `BookingPanelClient` (named export)

- [ ] **Step 1: Create booking-confirmation.tsx in `_components/`**

Copy `components/shared/booking-confirmation.tsx` verbatim to `app/(public)/courts/[id]/_components/booking-confirmation.tsx`.

- [ ] **Step 2: Create booking-checkout-form.tsx in `_components/`**

Copy `components/shared/booking-checkout-form.tsx` verbatim to `app/(public)/courts/[id]/_components/booking-checkout-form.tsx`.

- [ ] **Step 3: Create booking-panel-client.tsx in `_components/`**

Copy `components/shared/booking-panel-client.tsx` verbatim to `app/(public)/courts/[id]/_components/booking-panel-client.tsx`.

- [ ] **Step 4: Update page.tsx import**

In `app/(public)/courts/[id]/page.tsx`, change:
```tsx
import { BookingPanelClient } from '@/components/shared/booking-panel-client';
```
to:
```tsx
import { BookingPanelClient } from './_components/booking-panel-client';
```

- [ ] **Step 5: Delete originals**

Delete all three from `components/shared/`:
- `components/shared/booking-panel-client.tsx`
- `components/shared/booking-checkout-form.tsx`
- `components/shared/booking-confirmation.tsx`

- [ ] **Step 6: Verify build**

Run: `npm run build`
Expected: No errors related to booking-panel-client, booking-checkout-form, or booking-confirmation.

- [ ] **Step 7: Commit**

```bash
git add app/\(public\)/courts/\[id\]/_components/booking-panel-client.tsx app/\(public\)/courts/\[id\]/_components/booking-checkout-form.tsx app/\(public\)/courts/\[id\]/_components/booking-confirmation.tsx app/\(public\)/courts/\[id\]/page.tsx
git rm components/shared/booking-panel-client.tsx components/shared/booking-checkout-form.tsx components/shared/booking-confirmation.tsx
git commit -m "refactor(courts): colocate booking panel components in page _components"
```

---

### Final State

`app/(public)/courts/[id]/_components/` will contain:
```
_components/
  image-gallery.tsx
  review-card.tsx
  review-section.tsx   ← was already here
  booking-panel-client.tsx
  booking-checkout-form.tsx
  booking-confirmation.tsx
```

`components/shared/` retains:
```
shared/
  review-banner.tsx       ← used by pending-reviews-card.tsx
  review-dialog.tsx       ← used by pending-reviews-card.tsx
  ...
  (other unrelated shared components)
```

`app/(public)/courts/[id]/page.tsx` imports all page components via `./_components/` (except `ReviewSection` which was already correct).
