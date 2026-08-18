# Handling `ServiceResult` in Pages

Pages that consume a service returning `ServiceResult<T>` from `@/lib/utils/action-result` must handle each branch individually — not collapse non-success results into a single redirect or single throw.

## The Pattern

```ts
import { redirect } from 'next/navigation';
import { ActionResult } from '@/lib/utils/action-result';

export default async function Page() {
  const result = await getSomeServiceData();

  if (result.type === ActionResult.UNAUTHORIZED) {
    redirect(FORBIDDEN_PATH);
  }
  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }

  // After both guards, TS narrows result.data to T.
  const data = result.data;

  return /* JSX using data */;
}
```

## Branches

| `type`         | Meaning                               | Page action                                         |
| -------------- | ------------------------------------- | --------------------------------------------------- |
| `SUCCESS`      | Service returned its data.             | Read `result.data` (typed `T`).                    |
| `UNAUTHORIZED` | No session, or session lookup failed.| `redirect(FORBIDDEN_PATH)`.                        |
| `UNEXPECTED`   | Anything else — DB outage, bad data.  | `throw new Error(result.message)` so `error.tsx` renders the retry UI. |

`redirect()` only belongs in pages and layouts, never in services or data. `throw` only goes to `error.tsx`, never to a redirect.

## Why Per-Type, Not Collapsed

```ts
// Don't — collapses everything to one outcome
if (result.type !== ActionResult.SUCCESS) {
  redirect(FORBIDDEN_PATH);
}
const data = result.data;
```

- **Semantic accuracy.** `UNAUTHORIZED` means no session; `UNEXPECTED` means a server/DB failure. Reporting both as "access denied" hides real outages behind a misleading UX.
- **Recovery.** A throw lets the segment `error.tsx` render the retry UI. A redirect strips that option.
- **Type narrowing.** Matching each branch lets TS narrow `result.data` to `T` after the guards — no cast needed.

## When Adding a New Branch

When `ServiceResult<T>` grows a new variant (e.g. `FORBIDDEN`), add the matching branch in every page that consumes it. The pattern is the same: explicit check at the top, page-level action (`redirect`, `throw`, or render an inline error UI).

## Reference

First applied at `app/(protected)/customer/page.tsx` for the `getCustomerDashboardData()` result. Pattern mirrored from `app/(protected)/admin/page.tsx`, which handles the larger `BaseActionResult` union the same way.
