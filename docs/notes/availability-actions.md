# Availability Actions

The server-action transport for the admin availability screen. Wraps
`services/availability-service.ts` calls and maps their discriminated-union
results to action responses.

**File:** `actions/availability-actions.ts`

Pares with `docs/notes/layered-architecture.md` (result-union narrowing) and
`docs/notes/form-action-pattern.md` (the broader `'use server'` pattern; this
file is a narrower read+mutate variant without form input).

---

## 1. What the file exposes

Three server actions. Two read paths, one mutate path.

| Action                    | Purpose                                                  | Service it wraps                          |
| ------------------------- | -------------------------------------------------------- | ----------------------------------------- |
| `getCourtsAction`         | List all courts for the admin's availability grid        | `getCourtsForAdmin`                       |
| `getBlockedSlotsAction`   | List blocked slots for one court on one date             | `getBlockedSlotsForAdmin(courtId, date)`  |
| `toggleBlockedSlotAction` | Block or unblock a single slot for one court on one date | `createBlockedSlot` / `deleteBlockedSlot` |

All three return a discriminated-union action result — see `docs/notes/layered-architecture.md`
for the union shape and the `ActionResult.*` constants.

---

## 2. Result-type aliases — colocated with their action

Each action's `Promise<...>` return type is a named alias declared **directly
above** the function. The alias names the action's possible outcomes; the
function body only fills in the details.

```ts
// # <Action>Result — declared locally, directly above the action.
// # Drop branches the action cannot return; keep the union as narrow as possible
// # so TS narrows `result.data` after each guard.

type ReadCourtsResult =
  | SuccessResult<CourtDTO[]>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getCourtsAction(): Promise<ReadCourtsResult> {
  // ...
}
```

`toggleBlockedSlotAction`'s alias is structurally identical, but with
`SuccessResult<null>` since the mutation only confirms the toggle — there is
no payload to carry back.

```ts
type ToggleBlockedSlotResult =
  SuccessResult<null> | UnauthorizedResult | ForbiddenResult | UnexpectedResult;

export async function toggleBlockedSlotAction(
  courtId: number,
  dateStr: string,
  timeStr: string,
  isBlocked: boolean
): Promise<ToggleBlockedSlotResult> {
  // ...
}
```

**Why colocate:** the full set of outcomes is visible without leaving the file,
and the next reader meets the type and its only consumer in the same glance.
This is the same rule as `docs/notes/component-conventions.md` §6 for
component-local interfaces.

---

## 3. The forwarding pattern

Read actions do almost nothing — they call the service and forward the
result. The branch is only the SUCCESS re-shape: `data` and `message` are
preserved verbatim from the service's return.

```ts
export async function getCourtsAction(): Promise<ReadCourtsResult> {
  const result = await getCourtsForAdmin();
  if (result.type !== ActionResult.SUCCESS) {
    return result; // # Forward non-SUCCESS verbatim — service already mapped it.
  }
  return {
    type: ActionResult.SUCCESS,
    data: result.data,
    message: result.message,
  };
}
```

This pattern is a deliberate no-op for non-SUCCESS branches. The service is
the trust boundary that maps DB errors to `UNAUTHORIZED`/`FORBIDDEN`/
`UNEXPECTED` — the action doesn't re-map them. Anything else would be a
second source of truth for the error vocabulary.

**Why guard with `if (not SUCCESS)` rather than `switch`:** matches project
style (`docs/notes/form-action-pattern.md` §4). TS narrows the union after
the guard, so the return object only needs `type`/`data`/`message` from the
`SUCCESS` branch.

---

## 4. The mutate pattern — branching on `isBlocked`

`toggleBlockedSlotAction` collapses two operations (`create` and `delete`)
into a single action by branching on the `isBlocked` flag.

```ts
export async function toggleBlockedSlotAction(
  courtId: number,
  dateStr: string,
  timeStr: string,
  isBlocked: boolean
): Promise<ToggleBlockedSlotResult> {
  const result = isBlocked
    ? await createBlockedSlot(courtId, dateStr, timeStr)
    : await deleteBlockedSlot(courtId, dateStr, timeStr);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  return {
    type: ActionResult.SUCCESS,
    data: null,
    message: isBlocked ? 'Slot blocked.' : 'Slot unblocked.',
  };
}
```

**Why a ternary instead of two separate actions:** the UI sends a single
toggle event with the desired end state. Splitting into `blockSlotAction` /
`unblockSlotAction` would force the client to branch on its current view of
state before calling — duplicating the server's already-known answer. The
ternary keeps the client's call site flat.

**Why `data: null`:** there is no payload to return. The action confirms the
mutation; the next read (triggered by `router.refresh()` in the caller) will
reflect the new state. Returning a partial or empty DTO would invite callers
to render stale data.

---

## 5. Branches an action can return

None of the actions in this file return `VALIDATION` — inputs are
server-side primitives (`number`, `string`, `boolean`), so the safe-parse
step that produces `VALIDATION` is unnecessary. The comment at the top of
the file marks this:

```ts
// Read-only actions: no VALIDATION branch — inputs are server-side primitives.
```

| Branch         | When it appears here                             |
| -------------- | ------------------------------------------------ |
| `SUCCESS`      | Service returned data / mutation applied         |
| `UNAUTHORIZED` | Caller is not signed in                          |
| `FORBIDDEN`    | Caller is signed in but lacks the admin role     |
| `UNEXPECTED`   | Service caught an unexpected error and mapped it |

`NOT_FOUND` and `CONFLICT` are not produced here — the services don't emit
them today. If they ever do, add the corresponding result variant to the
alias.

---

## 6. Anti-patterns

- **Inline unions in the function signature** — `Promise<SuccessResult<...> | ForbiddenResult | ...>`. Inline unions hide the action's full outcome set behind a wall of type noise and make the alias hard to find. Always name the alias.
- **Re-mapping non-SUCCESS branches in the action** — the service already mapped them. Forwarding verbatim keeps the error vocabulary in one place.
- **Throwing from the action** for known failure modes — TS class info is lost across the server/client boundary. Return a branch instead.
- **Returning a partial DTO on `SUCCESS`** for the mutate path — `data: null` is correct. The next read is the source of truth for state.
- **Splitting `toggleBlockedSlotAction` into `block` / `unblock`** — duplicates the `isBlocked` branch the server already knows. Keep them folded.
- **Inconsistent union order** — the project convention is `Success → Unauthorized → Forbidden → Unexpected`. Prettier may collapse a small alias onto one line (as with `ToggleBlockedSlotResult`); the variant order is still the same.

---

## 7. Related

- `services/availability-service.ts` — the services these actions wrap; defines `getCourtsForAdmin`, `getBlockedSlotsForAdmin`, `createBlockedSlot`, `deleteBlockedSlot`.
- `utils/action-result.ts` — `ActionResult` constants and the per-branch result types.
- `types/availability.ts` — `CourtDTO` and `BlockedSlotDTO` carried on `SUCCESS`.
- `docs/notes/layered-architecture.md` — `ActionResult` constants and result-union narrowing.
- `docs/notes/form-action-pattern.md` — the broader `'use server'` action pattern (form-driven; this file is the read+mutate variant).
- `docs/notes/component-conventions.md` §6 — why local interfaces (and result aliases) are colocated with their consumer.
