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

  // Reading from window.location.search rather than useSearchParams is what
  // makes ?tab= survive every page change for free — we mutate the live query
  // string instead of rebuilding it.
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
    // Changing rows-per-page always returns to page 1 — the old page number
    // means something different under a new window size.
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
