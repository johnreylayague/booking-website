# Phase 2 Changes - /admin/pages?page=1 infinite-loop fix

Working tree: D:/Github/booking-website/.claude/worktrees/20-auth-add-user-type-admincustomer-role
Date: 2026-08-07
Phase 2 (Implement). Minimal root-cause fix only.

---

## Files changed

### 1. `app/(protected)/admin/pages/_components/pages-search.tsx:25-35`

The push-to-URL useEffect body is unchanged. Only the dependency array was
trimmed.

Before (line 35):

```ts
  }, [debouncedSearch, pathname, router, searchParams]);
```

After (line 35):

```ts
  }, [debouncedSearch]);
```

### 2. `app/(protected)/admin/pages/_components/pages-search.tsx:21-23`

The sync-from-URL effect's dependency array was already identical to the
target normalised shape; Phase 1's "normalise" instruction produced a no-op.
For the record, no edit was applied here. State before == state after:

```ts
  useEffect(() => {
    setSearchValue(searchParams.get('search') ?? '');
  }, [searchParams]);
```

`grep -n "}, \[" pages-search.tsx` after the change shows:

- Line 23: `}, [searchParams]);`
- Line 35: `}, [debouncedSearch]);`

Both dep arrays now match the working shape in
`app/(protected)/admin/courts/_components/courts-search.tsx:22,34` and
`app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx:27,39`.

---

## Why this is the root-cause fix

- `useSearchParams()` returns a new URLSearchParams reference on every render
  in Next.js 16. Putting `searchParams` in the push effect's deps means React
  re-fires the effect every render, which calls `router.push` unconditionally,
  which mutates the URL, which triggers another render with a new
  `searchParams` reference, which re-fires the effect... infinite loop.
- The push effect's single job is to publish the user's debounced typing into
  the URL. It should fire when `debouncedSearch` changes and only then.
  `pathname` and `router` are stable for the lifetime of the component on a
  given route, so they were redundant in the deps; `searchParams` was the
  hazard.
- Removing `searchParams` from the push effect breaks the cycle. The effect
  becomes a pure function of `debouncedSearch`, exactly mirroring the
  working pattern in `courts-search.tsx` and `rbac-tab-search.tsx`.

---

## What was deliberately NOT changed

- The body of the push effect (lines 26-34) - it already does the correct
  work; only the deps were wrong.
- The body of the sync effect (lines 21-23) - already correct.
- Comments, formatting, variable names, the `defaultValue` destructuring, the
  `useState`/`useDebounce` setup, the JSX - all untouched.
- `app/(protected)/admin/courts/_components/courts-search.tsx`,
  `app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx`, and
  any other file in the repo. Per the instructions, only
  `pages-search.tsx` was modified.
- No tests added (per `booking-website-manual-testing` memory).
- No dev/build/test commands run. Phase 3 will verify.

---

## Risks / regressions to watch in Phase 3

1. **Behavioural drift vs. before.** Before the fix, the push effect fired on
   every render (which it never should have). After the fix, it fires only on
   `debouncedSearch` change. There is no observable behaviour change in
   correctly-coded consumers: `pathname` and `router` are stable, and the
   effect's only input that matters is `debouncedSearch`. Verified by reading
   the surrounding pattern files which use the same single-dep shape.
2. **Back/forward navigation.** The sync-from-URL effect still fires on
   `searchParams` change (line 23, unchanged), so when the user navigates
   back/forward and the URL's `search` param changes, the input updates. The
   push effect will then re-run on the next `debouncedSearch` change (i.e.
   when the user types again), which is the existing/intended behaviour.
3. **Initial mount.** On a fresh visit to `/admin/pages?page=1`, the push
   effect fires once and pushes `?page=1` (no-op). The sync effect fires once
   (no-op). The loop is broken. Manual verification: navigate to
   `/admin/pages`, type in the search box, clear it, click a row, use
   pagination - search + page reset should behave as before.
4. **HMR / dev log.** The next `npm run dev` visit to `/admin/pages` should
   not show repeated `GET /admin/pages?page=1` lines in the dev log.

---

## Assumptions

- Phase 1's static analysis was correct: the bug is in `pages-search.tsx`
  and not in any other search component (including the RBAC one).
- The user misattributed the URL in the original bug report (the log URL is
  `/admin/pages?page=1`, not `/admin/rbac?page=1`). Same as Phase 1's
  Assumption A.
- `pathname` from `usePathname()` and `router` from `useRouter()` are stable
  references in Next.js 16 for the lifetime of a client component on a given
  route. Removing them from the deps produces no observable re-fire change.
- No external file reads from `pages-search.tsx` that depend on the old dep
  list (a static read would not). Grep would still be wise in Phase 3 if
  there is any test/reference file that snapshots the dep array.

---

## One-sentence summary

Removed `searchParams` (and the redundant `pathname`/`router`) from the
push-to-URL useEffect's dependency array in `pages-search.tsx`, leaving only
`[debouncedSearch]` so the effect fires on debounced-search changes only,
matching the working `courts-search.tsx` and `rbac-tab-search.tsx` pattern.
