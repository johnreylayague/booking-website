# Admin Bookings — Pagination & URL Search

## Context

The `/admin/bookings` page now shows real database data but has no pagination and uses client-side search. This spec adds URL-based pagination and search, following the established pattern from `/admin/courts`.

## Approach

URL-based pagination and search using query params (`page`, `pageSize`, `search`). Server Component reads params, calls DAL with pagination, renders results. Client components handle URL navigation.

## Data Flow

```
URL: /admin/bookings?page=1&pageSize=10&search=...
       │
       ▼
Page (Server Component)
       │ reads searchParams
       ▼
getAdminBookingsAction({ page, pageSize, search })
       │ calls DAL
       ▼
getAdminBookingsDTO({ page, pageSize, search })
       │ Prisma with skip/take
       ▼
{ items: AdminBookingDetailDTO[], total, totalPages }
       │
       ▼
BookingsTable ──► BookingsSearch ──► BookingsPaginationClient
```

## Changes

### 1. DAL — `data/booking-dto.ts`

Modify `getAdminBookingsDTO()` to accept params:

```typescript
export async function getAdminBookingsDTO(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [
          { referenceNumber: { contains: search } },
          { user: { profile: { fullName: { contains: search } } } },
          { user: { profile: { phoneNumber: { contains: search } } } },
        ],
      }
    : {};

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
      include: {
        court: { select: { name: true, location: true } },
        user: { include: { profile: { select: { fullName: true, phoneNumber: true } } } },
      },
    }),
    prisma.booking.count({ where }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  return {
    items: bookings.map(mapBookingToDetailDTO),
    total,
    totalPages,
  };
}
```

### 2. Server Action — `lib/actions/admin-bookings-actions.ts`

Update signature to accept and pass through params:

```typescript
export async function getAdminBookingsAction(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
  try {
    return await getAdminBookingsDTO(params);
  } catch (error) {
    console.error('Failed to fetch admin bookings:', error);
    return { items: [], total: 0, totalPages: 0 };
  }
}
```

### 3. Page — `app/(protected)/admin/bookings/page.tsx`

Read URL params and pass to action:

```typescript
interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminBookingsPage({ searchParams }: PageProps) {
  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const { items: bookings, total, totalPages } = await getAdminBookingsAction({
    page,
    pageSize,
    search,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Bookings</h1>
        <p className="text-muted-foreground">
          View and manage all court bookings
        </p>
      </div>

      <BookingsSearch />
      <BookingsTable bookings={bookings} />
      <BookingsPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}
```

### 4. New — `app/(protected)/admin/bookings/_components/bookings-search.tsx`

URL-based search (copy pattern from `courts-search.tsx`):

```typescript
'use client';

import { useRouter, usePathname } from 'next/navigation';
import { SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';

export function BookingsSearch() {
  const router = useRouter();
  const pathname = usePathname();

  const updateSearch = (value: string) => {
    const params = new URLSearchParams(window.location.search);
    if (value) {
      params.set('search', value);
    } else {
      params.delete('search');
    }
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="relative w-full max-w-sm">
      <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        placeholder="Search by reference, name, or phone..."
        className="pl-9"
        defaultValue={new URLSearchParams(window.location.search).get('search') ?? ''}
        onChange={(e) => updateSearch(e.target.value)}
      />
    </div>
  );
}
```

### 5. New — `app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx`

Copy from `courts-pagination-client.tsx`.

### 6. New — `app/(protected)/admin/bookings/_components/bookings-pagination.tsx`

Copy from `courts-pagination.tsx`.

### 7. Modify — `app/(protected)/admin/bookings/bookings-table.tsx`

Remove useState search (now handled by URL), add `showEmpty` prop for pagination:

```typescript
export function BookingsTable({ bookings, showEmpty = true }: { bookings: AdminBookingDetailDTO[]; showEmpty?: boolean }) {
  // Remove useState search — search is now URL-based

  return (
    <>
      {/* Remove search Input div */}
      <Table>...</Table>
      {bookings.length === 0 && showEmpty && (
        <div className="text-center py-8 text-muted-foreground">
          No bookings found matching your search.
        </div>
      )}
    </>
  );
}
```

## Defaults

- `page`: 1
- `pageSize`: 10 (max 100)
- `search`: '' (empty)

## Notes

- Search filters by: `referenceNumber`, `user.profile.fullName`, `user.profile.phoneNumber`
- The Prisma `OR` with nested relations requires careful `where` clause structure
- Error handling: server action returns empty items array on failure
