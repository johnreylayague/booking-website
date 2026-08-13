# Phase 1 Findings - /admin/rbac?page=1 repeated-GET investigation

Working tree: D:/Github/booking-website/.claude/worktrees/20-auth-add-user-type-admincustomer-role
Date: 2026-08-07
Next.js: 16.2.10 (installed). Server-actions / RSC are App Router.
Read-only analysis; no source files were modified.

---

## Root cause

There is **only one obvious infinite-loop codepath** in the four search components that
the RBAC feature uses, and it is **not on /admin/rbac** - it is in the Pages feature:

`app/(protected)/admin/pages/_components/pages-search.tsx:26-35`

```ts
useEffect(() => {
  const params = new URLSearchParams(searchParams);
  if (debouncedSearch) {
    params.set('search', debouncedSearch);
  } else {
    params.delete('search');
  }
  params.set('page', '1');
  router.push(`${pathname}?${params.toString()}`);
}, [debouncedSearch, pathname, router, searchParams]);   // searchParams in deps
```

**Explanation.** The effect depends on searchParams, but its body unconditionally calls
router.push and resets page=1. On /admin/pages?page=1 the loop is:

1. Mount. searchParams = {page=1}, debouncedSearch = ''.
2. Effect runs (mount). router.push('/admin/pages?page=1') (same URL).
3. useSearchParams() returns a NEW searchParams reference (Next.js reads from
   window.location per render).
4. Effect re-runs because searchParams ref changed. Push again.
5. GOTO 3 - infinite.

This produces a GET /admin/pages?page=1 request from the dev server on every iteration
(see Unknowns B for why the loop's URL appears in the log).

> **IMPORTANT caveat about the bug report.** I could not reproduce any loop on
> app/(protected)/admin/rbac/page.tsx. The RBAC search component
> (app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx:30-39) does NOT put
> searchParams in the useEffect deps, so it is NOT subject to the same bug. If the
> literal text "GET /admin/pages?page=1" in the report is accurate, then the URL the
> user is observing is the Pages page, and the description "/admin/rbac?page=1 causes"
> is misattributed. See Unknowns A for the alternate hypothesis. Either way, **the only
> loop-shaped code in the affected area is pages-search.tsx**.


---

## Data flow

### A. Loop on /admin/pages?page=1 (pages-search.tsx)

Trigger   : Page renders, PagesSearch mounts.
Hook read : useSearchParams() (next/navigation) -> URLSearchParams{page=1}.
State     : useState(searchParams.get('search') ?? '') -> ''; useDebounce(500) -> ''.
Effect #1 : setSearchValue(searchParams.get('search') ?? '') -- no-op on mount.
Effect #2 : builds params={page=1}, calls router.push('/admin/pages?page=1').
Re-render : useSearchParams() reads new window URL -> new URLSearchParams reference.
Effect #2 : re-runs because [..., searchParams] includes the unstable reference.
       -> infinite router.push -> infinite GET /admin/pages?page=1 in the dev log.

### B. RBAC page dataflow on /admin/rbac?page=1 (no loop observed)

| Step | File:Line | What happens |
|------|-----------|--------------|
| 1 | app/(protected)/admin/rbac/page.tsx:33-94 | Server Component. await searchParams, picks tab from parseRbacTab. Runs requireActionPermission(RBAC_VIEW). |
| 2 | app/(protected)/admin/rbac/page.tsx:53-59 | Pre-fetches all 4 lookups with Promise.all + withErrorHandling. |
| 3 | app/(protected)/admin/rbac/page.tsx:74-94 | For the active tab only, calls getRoles / getPermissions / getGroups / getUsersWithAssignments with {page,pageSize,search}. |
| 4 | app/(protected)/admin/rbac/page.tsx:106 | RbacTabs (client, only mutates URL on tab change rbac-tabs.tsx:21-25). |
| 5 | app/(protected)/admin/rbac/_components/{roles,permissions,groups,users}-tab.tsx | Server-rendered table per tab. |
| 6 | app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx:25-39 | Search input. **Both effects have stable refs** (searchParams only on sync effect, debouncedSearch only on push effect). On mount of /admin/rbac?page=1 it pushes once (page=1), then stops. |
| 7 | app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination-client.tsx:22-40 | Pagination only on click; no mount-time push. |

The RBAC chain contains no useEffect whose deps include a value the effect itself
updates. **No loop surfaced during static analysis of the RBAC tree.**


---

## Buttons / inputs / tabs inventory - /admin/rbac and its 4 tabs

All paths absolute and rooted at the working tree.

### Top-of-page chrome
| Element | File:line | Behavior | Works? |
|---|---|---|---|
| Tabs (Roles/Permissions/Groups/Users - 4 triggers) | app/(protected)/admin/rbac/_components/rbac-tabs.tsx:28-35 | onValueChange -> router.replace('/admin/rbac?tab={value}', {scroll:false}) wrapped in startTransition. Server page re-renders matching tab. | YES |

### Pagination (all 4 tabs share this)
File: app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination-client.tsx & ...-pagination.tsx
| Element | File:line | Behavior | Works? |
|---|---|---|---|
| First-page button (ChevronsLeft) | rbac-tab-pagination.tsx:72-81 | onPageChange(1) -> updateParams({page:'1'}) -> router.push. | YES |
| Prev-page button (ChevronLeft) | rbac-tab-pagination.tsx:82-91 | onPageChange(page-1), disabled when page<=1. | YES |
| Page-size Select | rbac-tab-pagination.tsx:51-67 | Options [10,25,50] -> onPageSizeChange -> updateParams({pageSize:N, page:'1'}). | YES |
| Next-page button (ChevronRight) | rbac-tab-pagination.tsx:96-105 | onPageChange(page+1). | YES |
| Last-page button (ChevronsRight) | rbac-tab-pagination.tsx:106-115 | onPageChange(totalPages). | YES |

### Search (all 4 tabs share this)
File: app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx
| Element | File:line | Behavior | Works? |
|---|---|---|---|
| Search Input type=search | rbac-tab-search.tsx:44-51 | Debounced 500ms push to URL with ?search=...&page=1. | YES (verified stable deps) |

### Roles tab - roles-tab.tsx + roles/*
| Element | File:line | Behavior | Works? |
|---|---|---|---|
| Add Role button | roles-tab.tsx:46 (rendered by RoleFormDialog mode=add -> roles/role-form-dialog.tsx:117-121) | Opens modal. On submit -> addRole server action. | YES |
| Edit-pencil (per row) | roles/role-form-dialog.tsx:122-128 | Opens modal pre-filled, calls updateRole. | YES |
| Manage-permissions icon (per row) | roles/role-permissions-dialog.tsx:36-41 | Opens AssignmentDialog; on save -> setRolePermissions. Caller preloaded via useEffect([role.id]) in roles/role-actions-cell.tsx:31-40. Single fire per row mount; cancelled-flag pattern, OK. | YES |
| Delete trash icon (per row) | ConfirmDeleteDialog shared/confirm-delete-dialog.tsx:78-82 | Confirms then deleteRole(role.id). | YES |

### Permissions tab - permissions-tab.tsx + permissions/*
| Element | File:line | Behavior | Works? |
|---|---|---|---|
| Add Permission button | permissions-tab.tsx:44 -> permissions/permission-form-dialog.tsx:117-121 | Opens modal, derived key preview, submit -> addPermission. permission-form-dialog.tsx:62-64 useEffect([derivedKey, setValue]) keeps RHF key field synced. | YES |
| Edit-pencil (per row) | permissions/permission-form-dialog.tsx:122-128 | Pre-fills, calls updatePermission. | YES |
| Delete trash icon (per row) | permissions/permissions-actions-cell.tsx:22-26 -> shared/confirm-delete-dialog.tsx | Calls deletePermission(permission.id). | YES |

### Groups tab - groups-tab.tsx + groups/*
| Element | File:line | Behavior | Works? |
|---|---|---|---|
| Add Group button | groups-tab.tsx:53 -> groups/group-form-dialog.tsx:117-121 | addGroup. | YES |
| Edit-pencil (per row) | groups/group-actions-cell.tsx:48 -> groups/group-form-dialog.tsx:122-128 | updateGroup. | YES |
| Members icon (per row) | groups/group-users-dialog.tsx:34-41 | AssignmentDialog -> setGroupMembers. Loaded via groups/group-actions-cell.tsx:32-44 useEffect([group.id]). | YES |
| Roles-shield icon (per row) | groups/group-roles-dialog.tsx:34-41 | AssignmentDialog -> setGroupRoles. | YES |
| Delete trash icon (per row) | groups/group-actions-cell.tsx:63-68 | deleteGroup(group.id). | YES |

### Users tab - users-tab.tsx + users/*
| Element | File:line | Behavior | Works? |
|---|---|---|---|
| Add User button | users-tab.tsx:53-58 -> users/add-user-dialog.tsx:122-129 | Two-tab modal (Groups/Direct Roles); submit -> createUserAsAdmin. | YES |
| Manage Access button (per row) | users/user-access-dialog.tsx:107-114 (only when canUpdate) | Two-tab modal. Loads via users/user-access-dialog.tsx:49-62 useEffect([open, user.id]). | YES |


---

## Reusable code references - patterns Phase 2 should mirror

1. **Stable-debounced search (USE THIS for pages-search fix and any new search box)**
   app/(protected)/admin/courts/_components/courts-search.tsx:9-48 and
   app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx:14-54.
   Both declare useEffect(..., [debouncedSearch]) -- no searchParams in the push effect.

2. **Pagination client (same shape across features)**
   app/(protected)/admin/courts/_components/courts-pagination-client.tsx:13-52,
   app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx:13-52,
   app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination-client.tsx:13-52.

3. **Pagination UI component (button + page-size Select)**
   app/(protected)/admin/courts/_components/courts-pagination.tsx (117 LOC, mirrored by
   rbac-tab-pagination.tsx).

4. **Server page shape (searchParams -> Promise.all of lookups + per-tab query)**
   app/(protected)/admin/courts/page.tsx:19-119 (canonical admin-list-page pattern).
   Documented in docs/workflow/05-frontend-conventions.md:186-280.

5. **Server-action + revalidatePath pattern**
   actions/rbac/page-actions.ts:32-149 (add/update/delete + revalidatePath('/admin/pages')).
   Template in docs/workflow/06-backend-conventions.md:13-174.

6. **DTO + service split**
   data/page-dto.ts:95-151 (findPagesPaginated, cache()-wrapped) +
   services/page-service.ts:145-161 (getPagesForAdminPage wraps it with
   requirePermission(PAGE_KEYS.adminAll) + withErrorHandling).

7. **Sidebar nav prop contract**
   app/(protected)/admin/layout.tsx:9-31 fetches visiblePages (cache-wrapped via
   services/page-service.ts:117-132), passes to components/admin/admin-sidebar.tsx.

---

## Assumptions

- The literal "GET /admin/pages?page=1" in the issue body is the URL **logged** by Next.js dev (the page whose handler is being invoked repeatedly), and the user mixed up the route label in the prose description. Treated as Pages-page loop because no other candidate explains the symptom.
- The Next.js dev log shows the route handler URL (not, say, the RSC _rsc= query), so the loop is real router.push/server-render, not a prefetch. Confirmed: Link viewport prefetching is short-circuited in dev (node_modules/next/dist/client/components/links.js onLinkVisibilityChanged returns early when NODE_ENV !== 'production'), and hover-prefetch is gated on !prefetchEnabled || process.env.NODE_ENV === 'development' (node_modules/next/dist/client/app-dir/link.js). So this is NOT a Link prefetch loop.
- useEffect dep comparison uses Object.is. Object.is('','')===true, so debounced-empty-value re-render would not retrigger a [debouncedSearch] effect.

---

## Unknowns

- **A. Did the user actually mean /admin/rbac?page=1 in the log?** If the loop is on RBAC (and "Pages" in the issue is a typo), static analysis finds no offending useEffect. Possible explanations I cannot verify without running the dev server:
  - Some external react-hook-form watchers (useWatch in permissions/permission-form-dialog.tsx:55-57) re-render with a new derivedKey on every render if the resolver redraws. The effect at :62-64 then re-runs setValue('key', derivedKey, {...}). Even with the same string, setValue returns quickly but does NOT retrigger the second-effect -- so this is probably not the loop, but I cannot prove it without an actual run.
  - Hot-module reload of a server-action file might re-execute revalidatePath('/admin/pages') from actions/rbac/page-actions.ts:128,144 during dev while the user has it open. That is a server-action call, not a router push, and should not appear as GET /admin/pages?page=1 on the user's CURRENT page.
  - The user might have edited one of the touched files in this worktree and HMR is rebuilding in a loop.
- **B. Why would a Pages-search loop fire while the user is on /admin/rbac?** Two plausible reasons: (i) the user clicked the "Pages" sidebar link and the actual ongoing visit is /admin/pages?page=1 (description got transposed); (ii) the AdminSidebar Link href=/admin/pages triggers an RSC prefetch via mountLinkInstance -> observeVisibility -> IntersectionObserver.handleIntersect -> onLinkVisibilityChanged, and even though production-only, a dev server may still emit a single GET that I am misreading as "repeated". Cannot confirm without npm run dev + browser capture.
- **C. The first useEffect in pages-search.tsx:21-23 deps include searchParams.** Same unstable-ref pattern; same hazard if anything in this file ever uses [searchValue] as the INPUT to that effect. Currently the effect only sets state, so it does not loop, but the bug-style dep list should be normalised regardless.

---

## Recommended fix (minimal, root-cause only)

app/(protected)/admin/pages/_components/pages-search.tsx:26-35

```diff
-  }, [debouncedSearch, pathname, router, searchParams]);
+  }, [debouncedSearch]);
```

That single change removes searchParams (and the redundant pathname / router)
from the effect's dependency array. The effect now mirrors the working pattern in
app/(protected)/admin/courts/_components/courts-search.tsx:34 and
app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx:39.

Why this is sufficient:

1. pathname and router are already stable references for the lifetime of the
   client component instance on a given route -- they never change inside this file.
2. searchParams from useSearchParams() returns a new reference on every render in
   Next.js 16. Including it as a dep guarantees re-fires; the effect's job is only to
   publish the user's typing, so it should fire on debouncedSearch change and only
   then.
3. URL -> input sync is handled by the FIRST effect (line 21-23) and only needs
   searchParams as a dep there.

No other change is needed to break the loop. If the loop is on /admin/rbac?page=1 (per
unknown A), escalate to Phase 2 with browser network capture so the actual logged
URL can be confirmed before fixing the wrong file.
