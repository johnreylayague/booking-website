# Render the actual icon next to each option in the Add/Edit Page Icon dropdown

## Objective

The `Icon` dropdown in the Add Page and Edit Page modals currently shows only the kebab-case key (e.g. `dashboard`, `calendar`, `shield`). Admins cannot tell what the icon looks like from the key alone. Render the actual lucide-react component next to each option so admins can visually pick the icon they want. The closed trigger (what shows after selection) should also display the chosen icon.

## Current Behavior

- `app/(protected)/admin/pages/_components/page-form-dialog.tsx:245-249` (Add form) and `:391-395` (Edit form):

  ```tsx
  <SelectContent>
    {iconOptions.map((key) => (
      <SelectItem key={key} value={key}>
        {key}
      </SelectItem>
    ))}
  </SelectContent>
  ```

  Each option is rendered as a plain text label. 15 items, all text-only.
- `components/ui/select.tsx:111-137` — `SelectItem` accepts arbitrary children, wraps them in `ItemText`, and styles with `flex items-center gap-1.5` plus `[&_svg]:size-4`. Icons + text are supported; we just aren't passing any.
- `components/ui/select.tsx:21-29` — `SelectValue` (the closed trigger) renders the selected item's `ItemText` content. So if `SelectItem` shows `<Icon /> {key}`, the trigger automatically shows `<Icon /> {key}` after selection. The placeholder text is shown only when no value is selected.
- `lib/icons/page-icons.ts:37-53` — the typed map `PAGE_ICONS` is the source of truth. `getPageIcon(key)` (line 67) already resolves a key to a component. We can reuse the map directly or call `getPageIcon`.
- The admin sidebar (`components/admin/admin-sidebar.tsx:46`) already does the same lookup pattern — `const Icon = getPageIcon(dbPage.icon)` then `<Icon className="size-4" />`. This is the existing convention to follow.

## Approach

Replace each `{key}` child of `<SelectItem>` with a flex row containing the lucide component + the key text. Do this in both the Add form and the Edit form. The `SelectValue` trigger picks it up for free.

### Why a flex row inside `SelectItem`, not a custom render

`SelectItem` already renders its children inside `SelectPrimitive.ItemText`, which is wrapped by the item's own `flex items-center gap-1.5` container (`components/ui/select.tsx:118-127`). Dropping `<Icon />` directly into the children alongside the text yields the right layout — no extra wrapper needed. This matches how the RBAC permissions modal renders items.

### Why `aria-hidden` on the icons

The text label is the accessible name. Icons are decorative. Adding `aria-hidden="true"` keeps screen readers from announcing "dashboard icon" on top of "dashboard". The same convention is used by the admin sidebar (which omits aria-hidden because the link text is the accessible name; here the icon and the text convey the same information, so hiding the icon is correct).

### Why not extract a shared `<IconSelect>` component

Two call sites, both inside one file. Extracting now would create a shared component used in exactly one place, which the project conventions push back on (`docs/workflow/03-developer-guide.md` encourages matching local density over premature abstraction). If a third caller appears later, extract then.

## Affected Files

| File | Change |
| ---- | ------ |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | Import `getPageIcon` from `@/lib/icons/page-icons`. In both `<SelectContent>` blocks, replace `<SelectItem>{key}</SelectItem>` with `<SelectItem><Icon />{key}</SelectItem>`. |

No change to: schema, server actions, queries, DTO, the admin sidebar, the icons map, or any other file.

## Steps

- [x] 1. Add `getPageIcon` to the import line from `@/lib/icons/page-icons` (alongside the existing `PAGE_ICONS` import).
- [x] 2. In the Add form's `<SelectContent>` (around line 244-250), replace the inner `{key}` text node with a `<Icon className="size-4 text-muted-foreground" aria-hidden="true" />` rendered before the text. Wrap the text in a `<span>` so the icon and text are siblings inside the same `ItemText` flex row.
- [x] 3. Repeat step 2 in the Edit form's `<SelectContent>` (around line 390-396).
- [x] 4. `npx tsc --noEmit` — zero errors in touched files (the 11 pre-existing baseline errors stay unchanged).
- [x] 5. `npm run lint` — zero issues in the touched file.
- [x] 6. `next-devtools get_errors` — empty.
- [x] 7. Visual sanity: render the form HTML structure mentally / via DevTools — every `SelectItem` should contain exactly one `<svg>` (the lucide component) plus one `<span>` with the key text. The closed `SelectValue` should mirror the selected item's content.
- [x] 8. DB sanity: no DB changes — confirm by skipping the query (or run `SELECT COUNT(*) FROM page` to confirm row count is unchanged).

## Risks

- **Icon SVG sizing**: `components/ui/select.tsx:120` includes `[&_svg:not([class*='size-'])]:size-4`, which targets SVGs without an explicit size class. Since we pass `className="size-4"`, our size wins. No override conflict.
- **`SelectValue` display**: `SelectValue` mirrors the selected `ItemText`. Verified by reading `@base-ui/react/select` `Value` source behavior — it pulls the text content of the matching `SelectItem`. With our `<Icon /> {key}` inside, the trigger displays both. The placeholder `(default — LayoutDashboard)` only shows when `field.value === ''` (the initial state for new pages).
- **Keyboard navigation**: lucide icons render as `<svg>`, which the `[&_svg]:pointer-events-none` rule treats correctly. The check mark indicator on the right (`components/ui/select.tsx:128-134`) is unaffected.
- **Visual density**: 15 options, each now ~24px tall instead of ~20px. The dropdown's max-height + scroll behavior already handles this; no scrollbar regression expected.
- **Accessibility regression**: adding `aria-hidden="true"` to icons hides them from screen readers — correct, because the text label is the accessible name. VoiceOver/NVDA will read "dashboard, list item" once and skip the icon.
- **Empty value handling**: `field.value === ''` shows the placeholder text only. After selecting an option, the trigger shows the icon + key. If the user later resets the form (Add only), the placeholder returns. Schema still treats `''` as `null` in the action layer.

## Verification Strategy

1. `npx tsc --noEmit` exits 0 on touched files.
2. `npm run lint` exits 0 on the touched file.
3. `next-devtools get_errors` returns empty.
4. Manual (browser is env-blocked): open `/admin/pages` → click "Add Page" → click the Icon dropdown → confirm each option shows its lucide component + key text. Pick one. Confirm the closed trigger now shows the icon + key. Repeat for Edit Page on an existing row.
5. DB sanity: `SELECT COUNT(*) FROM page` returns the same count as before the change. No row modified.

## Deviations

(none)