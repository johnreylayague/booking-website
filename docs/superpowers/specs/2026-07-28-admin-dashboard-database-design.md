# Admin Dashboard Database Integration Design

## Context

`app/(protected)/admin/page.tsx` currently displays mock data from `lib/mock-data.ts`. This design covers replacing that with live database data using the DTO/DAL/Actions pattern.

## Architecture

```
page.tsx (Server Component)
  └─ adminActions.getAdminDashboardData()
       └─ bookingDal.getDashboardData()
            └─ returns DTOs
```

| Layer | Location | Purpose |
|-------|----------|---------|
| DAL | `lib/queries/booking.ts` | Raw Prisma queries |
| DTO | `lib/dto/booking.ts` | Transformed UI-ready objects |
| Actions | `lib/actions/admin-actions.ts` | Orchestration, error handling |
| Page | `app/(protected)/admin/page.tsx` | Server component rendering |

## Data Transformations

### Status Mapping (DB → UI)

| DB (BookingStatus) | UI status string | Badge variant |
|---|---|---|
| `CONFIRMED` | `upcoming` | `default` |
| `COMPLETED` | `completed` | `outline` |
| `CANCELLED` | `cancelled` | `destructive` |
| `REFUNDED` | `refunded` | `destructive` |

### Date/Time Formatting

- DB `date`: `DateTime @db.Date` → `yyyy-MM-dd` string
- DB `startTime`/`endTime`: `DateTime @db.Time` → `HH:mm` string (e.g. `"09:00"`)

### Court Join

`booking.courtId` (Int) → `court.id` → get `court.name`

## Dashboard Stats

| Stat | Query |
|------|-------|
| Today's Bookings | `COUNT(*)` where `date = today` |
| Today's Revenue | `SUM(total)` where `date = today` |
| Total Courts | `COUNT(*)` from `court` table |
| Upcoming Bookings | `COUNT(*)` where `status = CONFIRMED AND date >= today` |
| Recent Bookings | `SELECT ... JOIN court ORDER BY createdAt DESC LIMIT 5` |

## File Changes

### Create: `lib/dto/booking.ts`

```typescript
export interface BookingDTO {
  id: string;
  referenceNumber: string;
  courtName: string;
  date: string;        // yyyy-MM-dd
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  total: number;
  status: 'upcoming' | 'completed' | 'cancelled' | 'refunded';
}

export interface DashboardStatsDTO {
  todaysBookings: number;
  todaysRevenue: number;
  totalCourts: number;
  upcomingBookings: number;
  recentBookings: BookingDTO[];
}

export interface DashboardDataDTO extends DashboardStatsDTO {
  // for future extension
}
```

### Create: `lib/queries/booking.ts`

- `getDashboardData(): Promise<DashboardDataDTO>` — single query hitting all 4 stats + recent bookings with court join

### Create: `lib/actions/admin-actions.ts`

- `getAdminDashboardData(): Promise<DashboardDataDTO>` — calls DAL, returns DTO, wraps in try/catch

### Modify: `app/(protected)/admin/page.tsx`

- Remove `import { bookings, courts } from "@/lib/mock-data";`
- Add `import { getAdminDashboardData } from "@/lib/actions/admin-actions";`
- Convert to async Server Component: `export default async function AdminDashboardPage()`
- Replace mock calculations with: `const data = await getAdminDashboardData()`
- Map `status` with `getStatusBadgeVariant()` — note DB status is uppercase (`CONFIRMED`) vs mock lowercase (`upcoming`)

## Notes

- Status mapping in `getStatusBadgeVariant()` needs update since mock data uses lowercase (`upcoming`) but DB uses uppercase (`CONFIRMED`)
- `Decimal` fields from Prisma need `Number()` conversion
- Time fields from MySQL are returned as Date objects — format to `HH:mm` string using `.toString().slice(0, 5)` or `date-fns`
