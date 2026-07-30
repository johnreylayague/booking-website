'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from '@/components/ui/pagination';

interface UsersPaginationClientProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

function pageHref(page: number, pageSize: number) {
  return `/admin/rbac?tab=users&page=${page}&pageSize=${pageSize}`;
}

export function UsersPaginationClient({
  page,
  pageSize,
  totalPages,
  total,
}: UsersPaginationClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const go = (targetPage: number) => {
    if (targetPage < 1 || targetPage > totalPages) return;
    startTransition(() => {
      router.replace(pageHref(targetPage, pageSize), { scroll: false });
    });
  };

  if (totalPages <= 1) {
    return (
      <div className="text-sm text-muted-foreground">
        Showing {total} user{total === 1 ? '' : 's'}
      </div>
    );
  }

  // Build visible pages with ellipsis
  const visible: (number | 'ellipsis')[] = [];
  const push = (n: number | 'ellipsis') => {
    if (visible[visible.length - 1] !== n) visible.push(n);
  };

  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= page - 1 && i <= page + 1)) {
      push(i);
    } else if (visible[visible.length - 1] !== 'ellipsis') {
      push('ellipsis');
    }
  }

  return (
    <div className="flex items-center justify-between">
      <div className="text-sm text-muted-foreground">
        Showing page {page} of {totalPages} ({total} users)
      </div>
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              onClick={(e) => {
                e.preventDefault();
                go(page - 1);
              }}
              aria-disabled={page === 1 || isPending}
              className={page === 1 ? 'pointer-events-none opacity-50' : ''}
            />
          </PaginationItem>
          {visible.map((p, i) =>
            p === 'ellipsis' ? (
              <PaginationItem key={`e-${i}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={p}>
                <PaginationLink
                  onClick={(e) => {
                    e.preventDefault();
                    go(p);
                  }}
                  isActive={p === page}
                  aria-disabled={isPending}
                >
                  {p}
                </PaginationLink>
              </PaginationItem>
            )
          )}
          <PaginationItem>
            <PaginationNext
              onClick={(e) => {
                e.preventDefault();
                go(page + 1);
              }}
              aria-disabled={page === totalPages || isPending}
              className={page === totalPages ? 'pointer-events-none opacity-50' : ''}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}