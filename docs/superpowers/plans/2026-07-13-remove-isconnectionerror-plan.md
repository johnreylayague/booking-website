# Remove isConnectionError Condition - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove `isConnectionError` conditional logic from the two error boundary components, replacing them with static generic error messages.

**Architecture:** Two targeted file edits to remove the boolean check and ternaries, substituting hardcoded generic messages. No other changes.

**Tech Stack:** Next.js (App Router error boundaries), TypeScript, React.

---

## Task 1: Simplify `app/admin/error.tsx`

**Files:**
- Modify: `app/admin/error.tsx:19-35`

- [ ] **Step 1: Edit `app/admin/error.tsx`**

Remove lines 19-22 (the `isConnectionError` variable definition).

In the `AlertTitle`, replace:
```tsx
{isConnectionError ? 'Database Connection Error' : 'Error Loading Data'}
```
with:
```tsx
Error Loading Data
```

In the `AlertDescription`, replace:
```tsx
{isConnectionError
  ? 'Cannot connect to the database. Check your connection and try again.'
  : 'Failed to load admin data. Please try again.'}
```
with:
```tsx
Failed to load admin data. Please try again.
```

- [ ] **Step 2: Verify the file looks correct**

Read `app/admin/error.tsx` and confirm:
- No `isConnectionError` reference remains
- `AlertTitle` text is `"Error Loading Data"`
- `AlertDescription` text is `"Failed to load admin data. Please try again."`
- All other markup (button, imports) is intact

---

## Task 2: Simplify `app/(main)/error.tsx`

**Files:**
- Modify: `app/(main)/error.tsx:22-38`

- [ ] **Step 1: Edit `app/(main)/error.tsx`**

Remove lines 22-25 (the `isConnectionError` variable definition).

In the `AlertTitle`, replace:
```tsx
{isConnectionError ? 'Connection Error' : 'Something went wrong'}
```
with:
```tsx
Something went wrong
```

In the `AlertDescription`, replace:
```tsx
{isConnectionError
  ? 'Unable to connect to the database. Please try again in a few moments.'
  : 'We encountered an unexpected error while loading this page.'}
```
with:
```tsx
We encountered an unexpected error while loading this page.
```

- [ ] **Step 2: Verify the file looks correct**

Read `app/(main)/error.tsx` and confirm:
- No `isConnectionError` reference remains
- `AlertTitle` text is `"Something went wrong"`
- `AlertDescription` text is `"We encountered an unexpected error while loading this page."`
- All other markup (dev card, button, imports) is intact

---

## Verification

- [ ] Both files have no remaining references to `isConnectionError`
- [ ] Error titles and descriptions match the generic (right-hand) values from the original ternaries
- [ ] No other error handling behavior changed
