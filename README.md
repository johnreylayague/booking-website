# booking-website

Court booking platform built with Next.js.

## Tech Stack

- **Framework**: Next.js 16.2.10 (App Router)
- **React**: 19.2.4
- **Database**: Prisma ORM with MariaDB adapter
- **Database Version**: MariaDB 10.6.24
- **UI**: shadcn/ui + Radix UI + Tailwind CSS 4
- **Forms**: React Hook Form + Zod
- **Testing**: Playwright

## Prerequisites

- Node.js 20+
- MariaDB 10.6.24 (or compatible version)
- npm

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma client
npx prisma generate

# 3. Set up environment variables
# Copy .env.example to .env and configure database connection

# 4. Run database migrations
npx prisma migrate dev

# 5. Seed the database (run both, in order)
npx prisma db seed              # RBAC: permissions, roles, groups, users
npx tsx prisma/court-seed.ts    # Catalog: sport types, venues, courts, hours, reviews

# 6. Start development server
npm run dev
```

The two seed scripts are idempotent and safe to re-run on a populated database.

## Environment Variables

```env
DATABASE_URL="mysql://user:password@localhost:3306/booking_website"
DB_HOST="localhost"
DB_PORT="3306"
DB_USER="root"
DB_PASSWORD="your-password"
DB_NAME="booking_website"
```

`DATABASE_URL` is used by Prisma migrations; the `DB_*` variables are required by `prisma/seed.ts` and `prisma/court-seed.ts`.

## Development Commands

```bash
npm run dev       # Start dev server at http://localhost:3000
npm run build     # Production build
npm run start     # Start production server
npm run lint      # ESLint checks
npm run format    # Format code with Prettier
npx prisma db seed             # Seed RBAC data (idempotent)
npx tsx prisma/court-seed.ts   # Seed catalog data (idempotent)
npx playwright test              # Run E2E tests
npx playwright test tests/<file> # Run specific test file
```

## Notes

- The project uses Tailwind CSS 4 with the new CSS-based configuration
- Database migrations use Prisma with the MariaDB adapter
- All external IDs use UUIDs; internal DB IDs use auto-increment
- [Next.js v16.2.10](https://github.com/vercel/next.js/blob/v16.2.10)

## Seeds (fresh database)

After running migrations on a fresh database, run these seeds in order.
Both are idempotent — safe to re-run on a populated database.

```bash
npx prisma db seed              # prisma/seed.ts — RBAC (permissions,
                                # roles, groups, users, page table)
npx tsx prisma/court-seed.ts    # Catalog (sport types, venues,
                                # courts, operating hours, reviews)
```

What each seed creates:

| Seed | Creates |
| --- | --- |
| `prisma/seed.ts` | `auth_permission` rows (incl. `pages.<route>` per-page keys), `auth_role`, `auth_group`, `auth_role_permission`, `auth_group_role`, `auth_user_group`, the admin/staff/customer user accounts (gated by `ADMIN_EMAIL`/`ADMIN_PASSWORD`/`STAFF_EMAIL`/`STAFF_PASSWORD` env vars), and every row in the `page` table — including the `icon` column for the admin sidebar. Run with `npx prisma db seed`. Pages seeded: `/` (Home), `/auth/customer` (Customer Login), `/admin` (Dashboard), `/admin/courts` (Manage Courts), `/admin/courts/*` (Court Detail), `/admin/availability` (Availability), `/admin/bookings` (Bookings), `/admin/rbac` (Roles & Permissions), `/admin/pages` (Pages), `/staff` (Staff Home), `/customer` (Account), `/customer/bookings` (My Bookings), `/customer/profile` (Profile), `/api/auth/**` (Better Auth Routes) |
| `prisma/court-seed.ts` | Demo catalog: sport types (Tennis, Basketball, etc.), venues, courts, operating hours, sample reviews |

If you only run one, run `prisma/seed.ts` first — the court seed depends
on sport types existing in the DB.
