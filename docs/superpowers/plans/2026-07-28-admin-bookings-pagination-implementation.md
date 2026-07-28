# Admin Bookings Pagination Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add URL-based pagination and search to `/admin/bookings`, following the pattern from `/admin/courts`.

**Architecture:** Server Component reads `searchParams` (page, pageSize, search) and passes to DAL. Client components handle URL navigation for pagination and search.

**Tech Stack:** Next.js Server Components, Prisma, TypeScript, URL search params

---

## File Structure

| File | Action | Purpose |
|------|--------|---------|
| `data/booking-dto.ts` | Modify | Update `getAdminBookingsDTO()` to accept pagination + search params |
| `lib/actions/admin-bookings-actions.ts` | Modify | Accept and pass through `{ page, pageSize, search }` |
| `app/(protected)/admin/bookings/page.tsx` | Modify | Read URL searchParams, pass to action |
| `app/(protected)/admin/bookings/bookings-table.tsx` | Modify | Remove client-side search state |
| `app/(protected)/admin/bookings/_components/bookings-search.tsx` | Create | URL-based search component |
| `app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx` | Create | URL navigation for pagination |
| `app/(protected)/admin/bookings/_components/bookings-pagination.tsx` | Create | Pagination UI |

---

## Task 1: Update DAL `getAdminBookingsDTO()`

**Files:**
- Modify: `data/booking-dto.ts`

- [ ] **Step 1: Update `getAdminBookingsDTO()` signature and implementation**

Replace the existing function (lines 254-264) with:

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

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add data/booking-dto.ts
git commit -m "feat: add pagination and search to getAdminBookingsDTO

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 2: Update Server Action

**Files:**
- Modify: `lib/actions/admin-bookings-actions.ts`

- [ ] **Step 1: Update `getAdminBookingsAction()` signature**

Replace the existing function with:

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

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add lib/actions/admin-bookings-actions.ts
git commit -m "feat: update getAdminBookingsAction for pagination params

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 3: Create BookingsSearch Component

**Files:**
- Create: `app/(protected)/admin/bookings/_components/bookings-search.tsx`

- [ ] **Step 1: Create `bookings-search.tsx`**

```tsx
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

- [ ] **Step 2: Commit**

```bash
git add app/\(protected\)/admin/bookings/_components/bookings-search.tsx
git commit -m "feat: add BookingsSearch URL-based search component

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 4: Create Pagination Components

**Files:**
- Create: `app/(protected)/admin/bookings/_components/bookings-pagination.tsx`
- Create: `app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx`

- [ ] **Step 1: Create `bookings-pagination.tsx`**

Copy from `app/(protected)/admin/courts/_components/courts-pagination.tsx` and rename:
- Rename interface from `CourtsPaginationProps` to `BookingsPaginationProps`
- No other changes needed

```tsx
'use client';

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface BookingsPaginationProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50];

export function BookingsPagination({
  page,
  pageSize,
  totalPages,
  total,
  onPageChange,
  onPageSizeChange,
}: BookingsPaginationProps) {
  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  return (
    <div className="flex items-center justify-between px-2">
      <div className="flex items-center gap-4">
        <div className="text-sm text-muted-foreground">
          Showing{' '}
          <span className="font-medium text-foreground">{startItem}</span> to{' '}
          <span className="font-medium text-foreground">{endItem}</span> of{' '}
          <span className="font-medium text-foreground">{total}</span> results
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(v) => onPageSizeChange(Number(v))}
          >
            <SelectTrigger className="h-8 w-17.5" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          aria-label="Go to first page"
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Go to previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="flex items-center gap-1 px-2 text-sm">
          Page <span className="font-medium">{page}</span> of{' '}
          <span className="font-medium">{totalPages || 1}</span>
        </span>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Go to next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          aria-label="Go to last page"
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `bookings-pagination-client.tsx`**

Copy from `app/(protected)/admin/courts/_components/courts-pagination-client.tsx` and rename:
- Rename component from `CourtsPaginationClient` to `BookingsPaginationClient`
- Rename interface from `CourtsPaginationClientProps` to `BookingsPaginationClientProps`

```tsx
'use client';

import { useRouter, usePathname } from 'next/navigation';
import { BookingsPagination } from './bookings-pagination';

interface BookingsPaginationClientProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

export function BookingsPaginationClient({
  page,
  pageSize,
  totalPages,
  total,
}: BookingsPaginationClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  const updateParams = (updates: Record<string, string | undefined>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined && value !== '') {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const handlePageChange = (newPage: number) => {
    updateParams({ page: String(newPage) });
  };

  const handlePageSizeChange = (newPageSize: number) => {
    updateParams({ pageSize: String(newPageSize), page: '1' });
  };

  return (
    <BookingsPagination
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      total={total}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
    />
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/\(protected\)/admin/bookings/_components/bookings-pagination.tsx app/\(protected\)/admin/bookings/_components/bookings-pagination-client.tsx
git commit -m "feat: add BookingsPagination and BookingsPaginationClient components

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 5: Update Page and Table

**Files:**
- Modify: `app/(protected)/admin/bookings/page.tsx`
- Modify: `app/(protected)/admin/bookings/bookings-table.tsx`

- [ ] **Step 1: Update `page.tsx`**

Replace the entire content with:

```tsx
import { getAdminBookingsAction } from "@/lib/actions/admin-bookings-actions";
import { BookingsTable } from "./bookings-table";
import { BookingsSearch } from "./_components/bookings-search";
import { BookingsPaginationClient } from "./_components/bookings-pagination-client";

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

- [ ] **Step 2: Update `bookings-table.tsx`**

Remove `useState` search since it's now URL-based. The component should:
1. Remove `useState` import (only useState for copied state remains)
2. Remove `searchQuery` state
3. Remove `setSearchQuery` from filteredBookings
4. Remove the search Input div
5. Keep `CopyButton` and `BookingDetailsDialog` as-is
6. Change prop from `bookings: AdminBookingDetailDTO[]` to `bookings: AdminBookingDetailDTO[]` (same)

Updated component structure:

```tsx
export function BookingsTable({ bookings }: { bookings: AdminBookingDetailDTO[] }) {
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingDetailDTO | null>(null);

  return (
    <>
      <Table>
        <TableHeader>...</TableHeader>
        <TableBody>
          {bookings.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="h-24 text-center">
                No bookings found matching your search.
              </TableCell>
            </TableRow>
          ) : (
            bookings.map((booking) => (
              // ... existing row mapping
            ))
          )}
        </TableBody>
      </Table>
    </>
  );
}
```

- [ ] **Step 3: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add app/\(protected\)/admin/bookings/page.tsx app/\(protected\)/admin/bookings/bookings-table.tsx
git commit -m "feat: add URL-based pagination and search to admin bookings page

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 6: Verify

- [ ] **Step 1: Start dev server and navigate to `/admin/bookings`**

```bash
npm run dev
```

Expected: Page loads with pagination controls and search box

- [ ] **Step 2: Test pagination**

Click next/previous page buttons — URL should update and results should change

- [ ] **Step 3: Test page size change**

Change rows per page — should update and reset to page 1

- [ ] **Step 4: Test search**

Type in search box — should filter results and reset to page 1

---

## Spec Coverage Check

| Spec Requirement | Task |
|------------------|------|
| DAL accepts pagination + search params | Task 1 |
| Server action accepts and passes params | Task 2 |
| Page reads URL searchParams | Task 5 |
| URL-based search component | Task 3 |
| Pagination UI component | Task 4 |
| Pagination client (URL nav) | Task 4 |
| Table uses URL data (no client search) | Task 5 |
| Defaults (page=1, pageSize=10, search='') | Task 5 |
