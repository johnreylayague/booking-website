# Show the chosen icon in the Icon dropdown trigger

## Objective

The previous plan assumed `SelectValue` would automatically mirror the `SelectItem` JSX content into the closed trigger. It does not. base-ui's `Select.Value` renders its `children` prop, and when `children` is provided as a function, that function overrides the placeholder entirely. Right now the trigger shows only the key text (or the placeholder). Render the icon + the key text inside the trigger so the admin sees what they picked.

## Current Behavior

- `app/(protected)/admin/pages/_components/page-form-dialog.tsx:241-243` (Add form) and `:387-389` (Edit form):

  ```tsx
  <SelectTrigger id={field.name}>
    <SelectValue placeholder="(default — LayoutDashboard)" />
  </SelectTrigger>
  ```

  No `children` is passed. base-ui falls back to the placeholder when nothing is selected, or to the selected item's `ItemText` text content when one is (`node_modules/@base-ui/react/select/value/SelectValue.mjs:30-49`).

- `node_modules/@base-ui/react/select/value/SelectValue.mjs:35-37`:

  ```js
  if (typeof childrenProp === 'function') {
    children = childrenProp(value);
  } else if (childrenProp != null) {
    children = childrenProp;
  } else if (!hasSelectedValue && placeholder != null && !hasNullLabel) {
    children = placeholder;
  } else if (Array.isArray(value)) {
    children = resolveMultipleLabels(value, items, itemToStringLabel);
  } else {
    children = resolveSelectedLabel(value, items, itemToStringLabel);
  }
  ```

  The fallback `resolveSelectedLabel` returns the **text label** of the selected item — i.e., the string content of `<SelectItem>`'s children as plain text. It does not walk the JSX tree. That is why the icon is missing from the trigger today.

- `components/ui/select.tsx:44` styles `SelectTrigger` with:

  ```
  *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5
  ```

  When `SelectValue` (which has `data-slot="select-value"`) returns multiple children, the trigger renders them as a flex row with `gap-1.5`. So returning `<Icon /><span>{value}</span>` already produces the right layout — no extra wrapper needed.

- The dropdown options already render the icon correctly (the previous plan's outcome): `app/(protected)/admin/pages/_components/page-form-dialog.tsx:245-259` (Add) and `:394-408` (Edit) wrap the lucide component + key text inside each `SelectItem`.

- `getPageIcon(key)` already returns the right lucide component for any valid key, falling back to `LayoutDashboard` for `null`/unknown — `lib/icons/page-icons.ts:67-71`. For the trigger specifically, we already know the value is a valid `PageIconKey` (the schema rejects everything else), so the function will always resolve.

## Approach

Replace each `<SelectValue placeholder="…" />` with `<SelectValue placeholder="…">{(value) => …}</SelectValue>`. The render function:
- Returns the placeholder text when `value` is empty (`''` is the unselected state — schema treats it as `null`).
- Returns `<Icon /><span>{value}</span>` when a key is selected.

The trigger's flex CSS (already in `components/ui/select.tsx:44`) handles the layout. No new component, no new utility.

### Why the placeholder prop stays

The placeholder prop is overridden once `children` is provided, but keeping it documents intent for anyone reading the code without checking base-ui's runtime. It's a comment-as-code, not a functional fallback.

### Why the same render function works for both Add and Edit

The trigger doesn't care whether the form is Add or Edit — it just receives `value` from react-hook-form's `Controller.field`. Both forms use `icon: ''` as the unselected default; both end up with the same render path. The function is identical across the two sites, but extracted as a local `const` only inside this file to keep the change local (matching the "no premature abstraction" guidance in `docs/workflow/03-developer-guide.md`).

### Why `getPageIcon('')` would also work but is the wrong choice here

`getPageIcon('')` returns `LayoutDashboard` (because the empty string is not in `PAGE_ICONS`, so it falls through to the default — `lib/icons/page-icons.ts:67-71`). If we used it, the unselected trigger would show the `LayoutDashboard` icon next to the placeholder text — confusing because the placeholder says "default — LayoutDashboard" but the actual DB state is `NULL`, not "LayoutDashboard". Returning the placeholder text only, with no icon, is unambiguous.

## Affected Files

| File | Change |
| ---- | ------ |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | Replace both `<SelectValue placeholder="…" />` calls with render-function versions that include the lucide icon. |

No change to: schema, server actions, queries, DTO, admin sidebar, icons map, SelectItem rendering (already correct from the previous plan), or any other file.

## Steps

- [x] 1. In the Add form (around line 241-243), change `<SelectValue placeholder="(default — LayoutDashboard)" />` to a function version that resolves `getPageIcon(value)` and returns `<Icon /> <span>{value}</span>` when `value` is truthy, and the placeholder text when it isn't.
- [x] 2. Repeat step 1 in the Edit form (around line 387-389).
- [x] 3. `npx tsc --noEmit` — zero errors on touched files (the 11 pre-existing baseline errors stay unchanged).
- [x] 4. `npm run lint` — zero issues in the touched file.
- [x] 5. `next-devtools get_errors` — empty.
- [x] 6. Mental render check: after selecting an option, the closed trigger should show `<svg class="size-4 text-muted-foreground"><…lucide paths…></svg> <span>dashboard</span>` (or whichever key). Without selecting, the trigger shows the placeholder text only.
- [x] 7. DB sanity: skip — no DB change.

## Risks

- **`value` type**: base-ui types `children` as `(value: any) => ReactNode`. We'll narrow it inside the function (`if (!value)` covers `''`, `null`, `undefined`). The narrowed branch uses `string` for the key lookup. Type-safe enough for this surface.
- **Placeholder behavior change**: today, when nothing is selected, base-ui shows the placeholder text. After this change, when nothing is selected, the function returns the placeholder text. Net user-visible behavior is identical in the unselected state.
- **Accessibility**: the trigger `<span>` now has icon + text children. The icon still has `aria-hidden="true"`, so screen readers announce only the key. Same accessibility as the dropdown options.
- **Layout regression**: the trigger's flex CSS already targets `[data-slot=select-value]` and forces flex + gap. Our fragment fits inside that. If the project ever swapped the `Select` component away from this shadcn wrapper, the flex behavior would have to be re-applied — out of scope here.
- **Re-render cost**: the render function runs every time the trigger re-renders. `getPageIcon` is a pure function with a constant lookup table — sub-microsecond cost. No memoization needed.

## Verification Strategy

1. `npx tsc --noEmit` exits 0 on touched files.
2. `npm run lint` exits 0 on the touched file.
3. `next-devtools get_errors` returns empty.
4. Manual (browser is env-blocked): open `/admin/pages` → click "Add Page" → Icon trigger shows the placeholder text only (no icon, since nothing is selected) → open dropdown → pick an option → trigger now shows the lucide icon + key text. Repeat for Edit Page on an existing row.
5. DB sanity: skip — no DB change.

## Deviations

(none)