# Spec: Remove isConnectionError Condition from Error Components

## Overview

Remove the `isConnectionError` conditional logic from the two Next.js error boundary components, simplifying them to show only generic error messages.

## Files Affected

- `app/(main)/error.tsx`
- `app/admin/error.tsx`

## Changes

### `app/admin/error.tsx`

**Before:**
```tsx
const isConnectionError =
  error.message.includes('pool') ||
  error.message.includes('timeout') ||
  error.message.includes('ECONNREFUSED');

<AlertTitle>
  {isConnectionError ? 'Database Connection Error' : 'Error Loading Data'}
</AlertTitle>
<AlertDescription>
  {isConnectionError
    ? 'Cannot connect to the database. Check your connection and try again.'
    : 'Failed to load admin data. Please try again.'}
</AlertDescription>
```

**After:**
```tsx
<AlertTitle>Error Loading Data</AlertTitle>
<AlertDescription>Failed to load admin data. Please try again.</AlertDescription>
```

### `app/(main)/error.tsx`

**Before:**
```tsx
const isConnectionError =
  error.message.includes('pool') ||
  error.message.includes('timeout') ||
  error.message.includes('ECONNREFUSED');

<AlertTitle>
  {isConnectionError ? 'Connection Error' : 'Something went wrong'}
</AlertTitle>
<AlertDescription>
  {isConnectionError
    ? 'Unable to connect to the database. Please try again in a few moments.'
    : 'We encountered an unexpected error while loading this page.'}
</AlertDescription>
```

**After:**
```tsx
<AlertTitle>Something went wrong</AlertTitle>
<AlertDescription>We encountered an unexpected error while loading this page.</AlertDescription>
```

## What Stays the Same

- Both files retain `'use client'` directive
- Both retain `useEffect` with `console.error` logging
- Both retain the `Alert`, `AlertTitle`, `AlertDescription` wrapper structure
- Both retain the `Retry`/`Try Again` button with `unstable_retry`
- `app/(main)/error.tsx` retains the dev-only error card (`NODE_ENV === 'development'`)

## Implementation

Single-pass edits to remove the `isConnectionError` variable and replace ternary conditionals with static strings.
