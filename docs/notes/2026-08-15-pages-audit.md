# Pages Layering Audit — 2026-08-15

**Goal:** Audit all 24 page files against `data/` → `services/` → `actions/` layering (code-format.md §5–8, §13).

**Result:** 6 A · 11 B · 7 C

---

## Summary

| Classification | Count | Action |
|---|---|---|
| A — Compliant | 6 | No work needed |
| B — Needs refactor | 11 | Create `data/` + `services/` + slim page |
| C — Pure UI | 7 | No data work; login forms / static pages |

B = 11 > 10 → plan split into 4 subsystem plans per Step 3 of the audit plan.

---

## Audit Table

### Admin (10 pages)

| Page | Classification | Issues |
|---|---|---|
| `admin/[...slug]/page.tsx` | A | Calls services only |
| `admin/availability/page.tsx` | A | Calls services only |
| `admin/bookings/page.tsx` | A | Calls services only |
| `admin/courts/page.tsx` | **B** | Calls DTO directly, inline transforms |
| `admin/operating-hours/page.tsx` | **B** | Inline business logic |
| `admin/pages/page.tsx` | **B** | Inline business logic |
| `admin/rbac/page.tsx` | **B** | Inline business logic |
| `admin/sport-types/page.tsx` | **B** | Inline business logic |
| `admin/venues/page.tsx` | **B** | Inline business logic |
| `admin/page.tsx` | C | Pure UI dashboard |

**Admin B pages:** 6 → refactor plan: `2026-08-15-admin-pages-refactor.md`

### Cashier (4 pages)

| Page | Classification | Issues |
|---|---|---|
| `cashier/bookings/page.tsx` | A | Calls server actions only |
| `cashier/dashboard/page.tsx` | A | Single server action call |
| `cashier/pos/page.tsx` | **B** | `withErrorHandling` + DTO import |
| `cashier/revenue/page.tsx` | A | Pass-through server action calls |

**Cashier B pages:** 1 → refactor plan: `2026-08-15-cashier-pages-refactor.md`

### Customer (3 pages)

| Page | Classification | Issues |
|---|---|---|
| `customer/bookings/page.tsx` | **B** | Inline filter/sort transforms |
| `customer/page.tsx` | **B** | ~50 lines of dashboard logic |
| `customer/profile/page.tsx` | **B** | Calls `@/lib/queries/profile` directly |

**Customer B pages:** 3 → refactor plan: `2026-08-15-customer-pages-refactor.md`

### Public (7 pages)

| Page | Classification | Issues |
|---|---|---|
| `auth/admin/login/page.tsx` | C | Login form |
| `auth/cashier/login/page.tsx` | C | Login form |
| `auth/customer/page.tsx` | C | Login form |
| `auth/staff/login/page.tsx` | C | Login form |
| `courts/[id]/page.tsx` | **B** | Inline `normalizeStringArray` transforms |
| `forbidden/page.tsx` | C | Static page |
| `(public)/page.tsx` | A | Already refactored (this session) |

**Public B pages:** 1 → refactor plan: `2026-08-15-public-pages-refactor.md`

---

## Refactor Plans

| Plan | B pages | File |
|---|---|---|
| Admin | 6 | `docs/superpowers/plans/2026-08-15-admin-pages-refactor.md` |
| Cashier | 1 | `docs/superpowers/plans/2026-08-15-cashier-pages-refactor.md` |
| Customer | 3 | `docs/superpowers/plans/2026-08-15-customer-pages-refactor.md` |
| Public | 1 | `docs/superpowers/plans/2026-08-15-public-pages-refactor.md` |
