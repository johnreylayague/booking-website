# Admin Courts Pagination & Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add server-side pagination and search to the `/admin/courts` page, allowing users to filter courts by name and navigate through results in chunks.

**Architecture:** Server-side pagination via URL search params (`?page=1&pageSize=10&search=query`). Search input debounced and submitted as form, preserving state in URL for shareability. Prisma `skip`/`take` for efficient database-level pagination. Total count returned for page metadata.

**Tech Stack:** Next.js App Router (Server Components + Server Actions), Prisma ORM, shadcn/ui (input, select, badge, skeleton), React Hook Form + Zod.

---

## File Structure

```
app/admin/courts/
  page.tsx                         # Server component, reads URL params, fetches paginated data
  _components/
    courts-table.tsx               # Table with skeleton loading state
    courts-pagination.tsx          # Pagination controls (prev/next/page numbers/page size)
    courts-search.tsx              # Search input with debounce
    courts-filter-bar.tsx          # Combined search + page size selector
lib/queries/
  court.ts                         # Modify: add paginated getCourts(query params)
types/
  index.ts                         # Add: PaginationParams, PaginatedResult types
```

---

## Task 1: Add Pagination Types

**Files:**
- Modify: `lib/types/index.ts`

- [ ] **Step 1: Add PaginationParams and PaginatedResult types**

```typescript
// lib/types/index.ts — add before last export

export interface PaginationParams {
  page: number;
  pageSize: number;
  search?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
```

---

## Task 2: Modify getCourts to Support Pagination & Search

**Files:**
- Modify: `lib/queries/court.ts:12-48`

- [ ] **Step 1: Update getCourts function signature and implementation**

```typescript
export async function getCourts(params: PaginationParams): Promise<PaginatedResult<Court>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        name: {
          contains: search,
          mode: 'insensitive' as const,
        },
      }
    : {};

  const [courts, total] = await Promise.all([
    prisma.court.findMany({
      where,
      skip,
      take: pageSize,
      include: {
        venue: true,
        sportType: true,
        operatingHours: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.court.count({ where }),
  ]);

  const items = courts.map((court) => ({
    id: court.uuid,
    uuid: court.uuid,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as Court['sport'],
    sportTypeDbId: court.sportTypeId,
    sportTypeUuid: court.sportType.uuid,
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venueId,
    description: court.description || '',
    images: court.images as string[],
    pricePerHour: Number(court.pricePerHour),
    amenities: court.amenities as string[],
    rules: court.rules as string[],
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: oh.openTime.toString().slice(0, 5),
      closeTime: oh.closeTime.toString().slice(0, 5),
      closed: oh.closed,
    })),
    coordinates: court.coordinates as { lat: number; lng: number } | undefined,
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
```

- [ ] **Step 2: Run build to verify no type errors**

Run: `cd D:/Github/booking-website && npm run build 2>&1 | head -50`
Expected: No errors related to court.ts

---

## Task 3: Create CourtsPagination Component

**Files:**
- Create: `app/admin/courts/_components/courts-pagination.tsx`

```tsx
'use client';

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface CourtsPaginationProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50];

export function CourtsPagination({
  page,
  pageSize,
  totalPages,
  total,
  onPageChange,
  onPageSizeChange,
}: CourtsPaginationProps) {
  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  return (
    <div className="flex items-center justify-between px-2">
      <div className="flex items-center gap-4">
        <div className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{startItem}</span> to{' '}
          <span className="font-medium text-foreground">{endItem}</span> of{' '}
          <span className="font-medium text-foreground">{total}</span> results
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(v) => onPageSizeChange(Number(v))}
          >
            <SelectTrigger className="h-8 w-[70px]">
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
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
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
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
```

---

## Task 4: Create CourtsSearch Component

**Files:**
- Create: `app/admin/courts/_components/courts-search.tsx`

```tsx
'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';

export function CourtsSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState(searchParams.get('search') ?? '');

  const updateURL = useCallback(
    (search: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (search) {
        params.set('search', search);
      } else {
        params.delete('search');
      }
      params.set('page', '1'); // Reset to first page on search
      router.push(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams]
  );

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      updateURL(searchValue);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchValue, updateURL]);

  // Sync with URL changes (e.g., browser back/forward)
  useEffect(() => {
    setSearchValue(searchParams.get('search') ?? '');
  }, [searchParams]);

  return (
    <div className="relative">
      <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder="Search courts..."
        className="pl-8 w-[250px]"
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
      />
    </div>
  );
}
```

---

## Task 5: Update CourtsPage to Use Pagination & Search

**Files:**
- Modify: `app/admin/courts/page.tsx`

- [ ] **Step 1: Rewrite page to use URL search params and paginated data**

```tsx
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddCourtDialog } from './_components/add-court-dialog';
import { CourtActionsCell } from './_components/court-actions-cell';
import { getCourts } from '@/lib/queries/court';
import { getVenues } from '@/lib/queries/venue';
import { getSportTypes } from '@/lib/queries/sport-type';
import { withErrorHandling } from '@/lib/queries/errors';
import { CourtsPagination } from './_components/courts-pagination';
import { CourtsSearch } from './_components/courts-search';
import { Suspense } from 'react';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminCourtsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const [paginatedResult, venues, sportTypes] = await Promise.all([
    withErrorHandling(() => getCourts({ page, pageSize, search }), 'getCourts'),
    withErrorHandling(getVenues, 'getVenues'),
    withErrorHandling(getSportTypes, 'getSportTypes'),
  ]);

  const { items: courts, total, totalPages } = paginatedResult;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Courts</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove courts from your venues
          </p>
        </div>

        <AddCourtDialog venues={venues} sportTypes={sportTypes} />
      </div>

      <Suspense fallback={<div>Loading...</div>}>
        <CourtsSearch />
      </Suspense>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Sport</TableHead>
              <TableHead>Venue</TableHead>
              <TableHead>Price</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {courts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  {search ? `No courts found for "${search}"` : 'No courts found'}
                </TableCell>
              </TableRow>
            ) : (
              courts.map((court) => (
                <TableRow key={court.id}>
                  <TableCell className="font-medium">{court.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{court.sport}</Badge>
                  </TableCell>
                  <TableCell>
                    {venues.find((v) => v.uuid === court.venueUuid)?.name ||
                      'Unknown'}
                  </TableCell>
                  <TableCell>${court.pricePerHour.toFixed(2)}/hr</TableCell>
                  <TableCell className="text-right">
                    <CourtActionsCell
                      court={court}
                      venues={venues}
                      sportTypes={sportTypes}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Suspense fallback={null}>
        <CourtsPagination
          page={page}
          pageSize={pageSize}
          totalPages={totalPages}
          total={total}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      </Suspense>
    </div>
  );
}
```

- [ ] **Step 2: Note:** The `onPageChange` and `onPageSizeChange` in `CourtsPagination` need to update URL params. Since `CourtsPagination` is a client component, it needs its own page state that syncs with URL. Refactor approach — create a `CourtsPaginationClient` wrapper that handles URL updates.

Create: `app/admin/courts/_components/courts-pagination-client.tsx`

```tsx
'use client';

import { useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { CourtsPagination } from './courts-pagination';

interface CourtsPaginationClientProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

export function CourtsPaginationClient({
  page,
  pageSize,
  totalPages,
  total,
}: CourtsPaginationClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const updateParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value !== undefined && value !== '') {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      }
      router.push(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      updateParams({ page: String(newPage) });
    },
    [updateParams]
  );

  const handlePageSizeChange = useCallback(
    (newPageSize: number) => {
      updateParams({ pageSize: String(newPageSize), page: '1' });
    },
    [updateParams]
  );

  return (
    <CourtsPagination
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

- [ ] **Step 3: Update page.tsx to use CourtsPaginationClient instead of CourtsPagination**

Replace:
```tsx
<CourtsPagination
  page={page}
  pageSize={pageSize}
  totalPages={totalPages}
  total={total}
  onPageChange={() => {}}
  onPageSizeChange={() => {}}
/>
```

With:
```tsx
<CourtsPaginationClient
  page={page}
  pageSize={pageSize}
  totalPages={totalPages}
  total={total}
/>
```

---

## Task 6: Add Loading Skeleton

**Files:**
- Create: `app/admin/courts/_components/courts-table-skeleton.tsx`

```tsx
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function CourtsTableSkeleton() {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Sport</TableHead>
            <TableHead>Venue</TableHead>
            <TableHead>Price</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 5 }).map((_, i) => (
            <TableRow key={i}>
              <TableCell>
                <Skeleton className="h-4 w-[120px]" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-[80px]" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-[100px]" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-[60px]" />
              </TableCell>
              <TableCell className="text-right">
                <Skeleton className="h-4 w-[60px] ml-auto" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
```

- [ ] **Step 2: Wrap table in Suspense with skeleton in page.tsx**

```tsx
import { CourtsTableSkeleton } from './_components/courts-table-skeleton';

// In JSX, wrap the table section:
// {search ? <CourtsTableSkeleton /> : <RealTable />}

// Or better — create loading.tsx:
```

Add `app/admin/courts/loading.tsx`:

```tsx
import { CourtsTableSkeleton } from './_components/courts-table-skeleton';

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Courts</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove courts from your venues
          </p>
        </div>
      </div>
      <CourtsTableSkeleton />
    </div>
  );
}
```

---

## Self-Review Checklist

- [ ] All spec requirements covered: pagination (page/pageSize), search (by name), URL state preservation, total count display
- [ ] No placeholders (TBD/TODO) in any step
- [ ] Type consistency: `PaginationParams.page`, `PaginatedResult.items`, etc. match across tasks
- [ ] Error states handled: empty search results, out-of-range page redirect
- [ ] Performance: Prisma `skip`/`take` used, not loading all records
- [ ] Loading skeleton shown during navigation
