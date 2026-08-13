# Checkout Refactor: useState Initializer (No eslint-disable)

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `app/(protected)/customer/checkout/page.tsx` to read `sessionStorage` via a `useState` lazy initializer instead of `useEffect`, eliminating the `set-state-in-effect` ESLint error and the `eslint-disable` comment block.

**Architecture:** Replace `useEffect`-based sessionStorage reading with a `useState` lazy initializer. The state initializer runs once on the client at mount time — no `useEffect` needed, no `setState` calls in effect, no lint error.

---

## Task 1: Replace useEffect with useState Lazy Initializer

**Files:**
- Modify: `app/(protected)/customer/checkout/page.tsx`

---

- [ ] **Step 1: Read the current file**

Read `app/(protected)/customer/checkout/page.tsx` in full.

---

- [ ] **Step 2: Identify what to remove**

Find and plan to remove:
- `const [hasCheckedStorage, setHasCheckedStorage] = useState(false);` (line ~20)
- The `useEffect` that calls `setHasCheckedStorage(true)` and `setPendingBooking(...)` (lines ~24-34)
- The `/* eslint-disable react-hooks/set-state-in-effect */` ... `/* eslint-enable */` block comment
- The first `if (!hasCheckedStorage)` render branch (the loading spinner)

---

- [ ] **Step 3: Replace state with lazy initializer**

Replace:
```tsx
const [pendingBooking, setPendingBooking] = useState<PendingBookingDTO | null>(null);
const [hasCheckedStorage, setHasCheckedStorage] = useState(false);
```

With:
```tsx
const [pendingBooking, setPendingBooking] = useState<PendingBookingDTO | null>(() => {
  if (typeof window === 'undefined') return null;
  const stored = sessionStorage.getItem("pendingBooking");
  if (!stored) return null;
  try {
    return JSON.parse(stored) as PendingBookingDTO;
  } catch {
    return null;
  }
});
```

This initializer runs once on mount — equivalent to the `useEffect` behavior but without the effect.

---

- [ ] **Step 4: Remove the useEffect**

Delete the entire `useEffect` block that reads sessionStorage and sets state.

---

- [ ] **Step 5: Update the conditional render**

Replace the three-way conditional (loading → empty state → form):
```tsx
if (!hasCheckedStorage) {
  return <spinner>;
}
if (!pendingBooking) {
  return <empty state>;
}
```

With a two-way conditional (empty state → form — no loading spinner needed since `useState` initializer is synchronous):
```tsx
if (!pendingBooking) {
  return <empty state>;
}
```

The empty state renders immediately when `pendingBooking` is `null` from the initializer.

---

- [ ] **Step 6: Remove unused imports**

- Remove `useEffect` from React import if no longer used
- Remove `Loader2Icon` from Lucide import if no longer used for the loading spinner
- Keep `CalendarX` and `Button`

---

- [ ] **Step 7: Run lint and type check**

```bash
npx eslint "app/(protected)/customer/checkout/page.tsx"
npx tsc --noEmit
```

Both must pass clean — no ESLint errors, no TypeScript errors.

---

- [ ] **Step 8: Commit**

```bash
git add app/(protected)/customer/checkout/page.tsx
git commit -m "refactor(customer): use useState lazy initializer for sessionStorage — no useEffect, no eslint-disable

Co-Authored-By: Claude <noreply@anthropic.com>"
```
