'use client';

import { useRouter, usePathname } from 'next/navigation';
import { RbacTabPagination } from './rbac-tab-pagination';

interface RbacTabPaginationClientProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

export function RbacTabPaginationClient({
  page,
  pageSize,
  totalPages,
  total,
}: RbacTabPaginationClientProps) {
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
    <RbacTabPagination
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      total={total}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
    />
  );
}
