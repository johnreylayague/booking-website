# Unused Permissions Audit & Action Items

> **Date:** October 2, 2026  
> **Source File:** [`constants/permissions.ts`](file:///D:/Github/worktrees/enforce-permission-checks-remove-wildcards/constants/permissions.ts)  
> **Status:** Open / Backlog  

---

## Executive Summary

An audit of the permission constants defined in [`constants/permissions.ts`](file:///D:/Github/worktrees/enforce-permission-checks-remove-wildcards/constants/permissions.ts) was conducted across the codebase. 

With page access control handled dynamically by [`app/(protected)/layout.tsx`](file:///D:/Github/worktrees/enforce-permission-checks-remove-wildcards/app/%28protected%29/layout.tsx) via `requirePageAccess(pathname)` (which checks the `page` and `auth_group_page` database tables), static page-level permission constants (`PAGES_*`) are no longer needed inside service-level checks. Furthermore, several resource domain CRUD permissions exist in database seed definitions but are not yet enforced in backend services or server actions.

### Key Stats
* **Total Defined Constants:** 58
* **Actively Used Permissions:** 27
* **Unused Permissions:** 31 (7 domain CRUD + 24 static page keys)

---

## 1. Unused Resource Domain Permissions (7 Keys)

These domain CRUD permissions exist in `prisma/seed.ts` (populating `auth_permission`) and [`constants/permissions.ts`](file:///D:/Github/worktrees/enforce-permission-checks-remove-wildcards/constants/permissions.ts), but are **not currently enforced** by any `requirePermission()` or `hasPermission()` checks in backend services or server actions.

| Permission Constant | Raw Value | Status / Action Item |
| :--- | :--- | :--- |
| `USERS_CREATE` | `users.create` | Reserved for future user creation endpoints/forms |
| `USERS_DELETE` | `users.delete` | Reserved for future user deletion/ban features |
| `BOOKINGS_DELETE` | `bookings.delete` | Reserved for future booking deletion/purge administrative features |
| `SETTINGS_VIEW` | `settings.view` | Reserved for future system settings view page/service |
| `SETTINGS_UPDATE` | `settings.update` | Reserved for future system settings update page/service |
| `REVIEWS_VIEW` | `reviews.view` | Reserved for future review moderation list service |
| `CUSTOMERS_VIEW` | `customers.view` | Reserved for future customer directory service |

---

## 2. Unused Page-Level Permission Keys (24 Keys)

Because protected layout routing checks `page` and `auth_group_page` tables directly, these explicit `PAGES_*` constants are unused in backend service logic and can be evaluated for removal or consolidation:

* `PAGES_COURTS` (`pages.courts`)
* `PAGES_BOOKINGS` (`pages.bookings`)
* `PAGES_AVAILABILITY` (`pages.availability`)
* `PAGES_VENUES` (`pages.venues`)
* `PAGES_SPORT_TYPES` (`pages.sport-types`)
* `PAGES_HOME` (`pages.home`)
* `PAGES_ADMIN_DASHBOARD` (`pages.admin.dashboard`)
* `PAGES_ADMIN_VENUES` (`pages.admin.venues`)
* `PAGES_ADMIN_SPORT_TYPES` (`pages.admin.sport-types`)
* `PAGES_ADMIN_OPERATING_HOURS` (`pages.admin.operating-hours`)
* `PAGES_ADMIN_AVAILABILITY` (`pages.admin.availability`)
* `PAGES_ADMIN_BOOKINGS` (`pages.admin.bookings`)
* `PAGES_ADMIN_COURTS` (`pages.admin.courts`)
* `PAGES_ADMIN_RBAC` (`pages.admin.rbac`)
* `PAGES_CUSTOMER_DASHBOARD` (`pages.customer.dashboard`)
* `PAGES_CUSTOMER_PROFILE` (`pages.customer.profile`)
* `PAGES_CUSTOMER_BOOKINGS` (`pages.customer.bookings`)
* `PAGES_CUSTOMER_CHECKOUT` (`pages.customer.checkout`)
* `PAGES_STAFF_NAMESPACE` (`pages.staff.`)
* `PAGES_STAFF` (`pages.staff`)
* `PAGES_STAFF_DASHBOARD` (`pages.staff.dashboard`)
* `PAGES_CASHIER_DASHBOARD` (`pages.cashier.dashboard`)
* `PAGES_CASHIER_POS` (`pages.cashier.pos`)
* `PAGES_CASHIER_BOOKINGS` (`pages.cashier.bookings`)

---

## 3. Actively Used Permissions (27 Keys)

For reference, the following 27 permission constants are actively enforced across services, server actions, and route protection:

* **Users & Profile:** `USERS_VIEW`, `USERS_UPDATE`, `PROFILE_VIEW`, `PROFILE_UPDATE`
* **Bookings & Reviews:** `BOOKINGS_VIEW`, `BOOKINGS_CREATE`, `BOOKINGS_UPDATE`, `REVIEWS_CREATE`
* **Availability & Reports:** `AVAILABILITY_VIEW`, `AVAILABILITY_UPDATE`, `REPORTS_VIEW`
* **Section Access Gates:** `ADMIN_ACCESS`, `STAFF_ACCESS`, `CASHIER_ACCESS`, `CUSTOMER_ACCESS`
* **RBAC Operations:** `RBAC_VIEW`, `RBAC_CREATE`, `RBAC_UPDATE`, `RBAC_DELETE`
* **Active Page Namespaces/Gates:** `PAGES_RBAC`, `PAGES_ADMIN_NAMESPACE`, `PAGES_ADMIN`, `PAGES_ADMIN_PAGES`, `PAGES_CUSTOMER_NAMESPACE`, `PAGES_CUSTOMER`, `PAGES_CASHIER_NAMESPACE`, `PAGES_CASHIER_REVENUE`

---

## Next Steps / Recommendations

1. **Clean Up Redundant `PAGES_*` Constants:** Evaluate deprecating or removing unused static `PAGES_*` constants from `constants/permissions.ts` since page routing is driven by the `page` table in the database.
2. **Implement Missing Domain Enforcement:** When implementing new features (e.g. user management, review moderation, system settings), wire up the unused domain permissions (`users.create`, `settings.update`, etc.) in the respective service files.
