# Admin Dashboard Database Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace mock data in `app/(protected)/admin/page.tsx` with live database data using DTO/DAL/Actions pattern.

**Architecture:** Data flows: Server Component page → Action (`getAdminDashboardData`) → DAL (`getDashboardData` in `lib/queries/booking.ts`) → Prisma → DB. DAL returns raw Prisma records; DTO transforms them to UI-ready shapes with status mapping.

**Tech Stack:** Prisma ORM, MySQL, Next.js Server Components, date-fns

---

## File Map

| File | Action |
|------|--------|
| `lib/dto/booking.ts` | Create — DTO types |
| `lib/queries/booking.ts` | Create — DAL with Prisma queries |
| `lib/actions/admin-actions.ts` | Create — action wrapper |
| `app/(protected)/admin/page.tsx` | Modify — use action instead of mock data |

---

## Task 1: Create DTO types in `lib/dto/booking.ts`

**Files:**
- Create: `lib/dto/booking.ts`

- [ ] **Step 1: Write the DTO file**

```typescript
// lib/dto/booking.ts

export type BookingStatusDTO = 'upcoming' | 'completed' | 'cancelled' | 'refunded';

export interface BookingDTO {
  id: string;
  referenceNumber: string;
  courtName: string;
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  total: number;
  status: BookingStatusDTO;
}

export interface DashboardDataDTO {
  todaysBookings: number;
  todaysRevenue: number;
  totalCourts: number;
  upcomingBookings: number;
  recentBookings: BookingDTO[];
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/dto/booking.ts
git commit -m "feat(admin): add booking DTO types"
```

---

## Task 2: Create DAL in `lib/queries/booking.ts`

**Files:**
- Create: `lib/queries/booking.ts`

- [ ] **Step 1: Write the DAL**

```typescript
// lib/queries/booking.ts
import { prisma } from '@/lib/prisma';
import { BookingDTO, DashboardDataDTO } from '@/lib/dto/booking';

function mapStatusToUI(status: string): BookingDTO['status'] {
  switch (status) {
    case 'CONFIRMED':
      return 'upcoming';
    case 'COMPLETED':
      return 'completed';
    case 'CANCELLED':
      return 'cancelled';
    case 'REFUNDED':
      return 'refunded';
    default:
      return 'upcoming';
  }
}

function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTime(time: Date): string {
  return time.toString().slice(0, 5); // e.g. "09:00"
}

export async function getDashboardData(): Promise<DashboardDataDTO> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = formatDate(today);

  const [
    todaysBookingsCount,
    todaysRevenueSum,
    totalCourts,
    upcomingCount,
    recentBookingsRaw,
  ] = await Promise.all([
    prisma.booking.count({
      where: { date: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) } },
    }),
    prisma.booking.aggregate({
      where: { date: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) } },
      _sum: { total: true },
    }),
    prisma.court.count(),
    prisma.booking.count({
      where: {
        status: 'CONFIRMED',
        date: { gte: today },
      },
    }),
    prisma.booking.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { court: { select: { name: true } } },
    }),
  ]);

  const todaysRevenue = todaysRevenueSum._sum.total
    ? Number(todaysRevenueSum._sum.total)
    : 0;

  const recentBookings: BookingDTO[] = recentBookingsRaw.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtName: b.court.name,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    total: Number(b.total),
    status: mapStatusToUI(b.status),
  }));

  return {
    todaysBookings: todaysBookingsCount,
    todaysRevenue,
    totalCourts,
    upcomingBookings: upcomingCount,
    recentBookings,
  };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors related to `lib/queries/booking.ts`

- [ ] **Step 3: Commit**

```bash
git add lib/queries/booking.ts
git commit -m "feat(admin): add booking DAL with getDashboardData query"
```

---

## Task 3: Create Action in `lib/actions/admin-actions.ts`

**Files:**
- Create: `lib/actions/admin-actions.ts`

- [ ] **Step 1: Write the action**

```typescript
// lib/actions/admin-actions.ts
'use server';

import { getDashboardData } from '@/lib/queries/booking';
import { DashboardDataDTO } from '@/lib/dto/booking';

export async function getAdminDashboardData(): Promise<DashboardDataDTO> {
  try {
    return await getDashboardData();
  } catch (error) {
    console.error('Failed to fetch admin dashboard data:', error);
    // Return empty data on error so page still renders
    return {
      todaysBookings: 0,
      todaysRevenue: 0,
      totalCourts: 0,
      upcomingBookings: 0,
      recentBookings: [],
    };
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add lib/actions/admin-actions.ts
git commit -m "feat(admin): add getAdminDashboardData server action"
```

---

## Task 4: Update `app/(protected)/admin/page.tsx`

**Files:**
- Modify: `app/(protected)/admin/page.tsx:1-155`

**Changes:**
1. Remove `import { bookings, courts } from "@/lib/mock-data";`
2. Add `import { getAdminDashboardData } from "@/lib/actions/admin-actions";`
3. Change `export default function AdminDashboardPage()` to `export default async function AdminDashboardPage()`
4. Replace mock data usage with `const data = await getAdminDashboardData()`
5. Update all references: `todaysBookings.length` → `data.todaysBookings`, `todaysRevenue` → `data.todaysRevenue`, `courts.length` → `data.totalCourts`, `upcomingBookings` → `data.upcomingBookings`
6. In the table, map `booking.status` correctly — note the badge variant mapping function already handles uppercase DB statuses vs lowercase UI statuses

- [ ] **Step 1: Apply the edits**

The exact replacement for the page:

```tsx
// At top of file, replace:
// import { bookings, courts } from "@/lib/mock-data";
// with:
import { getAdminDashboardData } from "@/lib/actions/admin-actions";

// Change function signature from:
// export default function AdminDashboardPage()
// to:
export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();

// Replace the entire stats block (inside the function body, replacing lines 65-72):
  const today = format(new Date(), "yyyy-MM-dd");

// Replace all StatCard calls to use data:
  <StatCard title="Today's Bookings" value={data.todaysBookings} ... />
  <StatCard title="Today's Revenue" value={`$${data.todaysRevenue.toFixed(2)}`} ... />
  <StatCard title="Total Courts" value={data.totalCourts} ... />
  <StatCard title="Upcoming Bookings" value={data.upcomingBookings} ... />

// Replace table body mapping:
            {data.recentBookings.map((booking) => (
              <TableRow key={booking.id}>
                <TableCell className="font-medium">
                  {booking.referenceNumber}
                </TableCell>
                <TableCell>{booking.courtName}</TableCell>
                <TableCell>
                  {format(new Date(booking.date), "MMM d, yyyy")}
                </TableCell>
                <TableCell>${booking.total.toFixed(2)}</TableCell>
                <TableCell>
                  <Badge variant={getStatusBadgeVariant(booking.status)}>
                    {booking.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Test in browser**

Run: `npm run dev` and navigate to `http://localhost:3000/admin`
Expected: Dashboard loads with real data from database, stats cards show correct counts, recent bookings table shows real bookings with court names

- [ ] **Step 4: Commit**

```bash
git add app/(protected)/admin/page.tsx
git commit -m "feat(admin): use database data instead of mock data in dashboard"
```

---

## Verification Checklist

After all tasks:
- [ ] `npx tsc --noEmit` passes with no errors
- [ ] `npm run lint` passes
- [ ] Admin dashboard at `/admin` renders without errors
- [ ] Stats cards show real counts from DB
- [ ] Recent bookings table shows real bookings with court names
- [ ] Status badges display correctly (CONFIRMED → upcoming → default badge)
