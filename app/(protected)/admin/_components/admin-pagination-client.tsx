'use client';

import { useRouter, usePathname } from 'next/navigation';
import { AdminPagination } from './admin-pagination';

interface AdminPaginationClientProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

export function AdminPaginationClient({
  page,
  pageSize,
  totalPages,
  total,
}: AdminPaginationClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  const updateParams = (updates: Record<string, string | undefined>) => {
    // Lazy — avoids SSR ReferenceError when `window` is absent.
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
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
    <AdminPagination
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      total={total}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
    />
  );
}
