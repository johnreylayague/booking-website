'use client';

import { useRouter, usePathname } from 'next/navigation';
import { OperatingHoursPagination } from './operating-hours-pagination';

interface OperatingHoursPaginationClientProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

export function OperatingHoursPaginationClient({
  page,
  pageSize,
  totalPages,
  total,
}: OperatingHoursPaginationClientProps) {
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
    <OperatingHoursPagination
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      total={total}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
    />
  );
}
