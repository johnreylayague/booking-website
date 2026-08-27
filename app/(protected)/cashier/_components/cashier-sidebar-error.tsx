'use client';

import { useRouter } from 'next/navigation';
import { AlertTriangleIcon, RefreshCwIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

interface CashierSidebarErrorProps {
  message: string;
}

export function CashierSidebarError({ message }: CashierSidebarErrorProps) {
  const router = useRouter();

  return (
    <aside className="w-64 border-r bg-muted/30 p-4">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertTriangleIcon />
          </EmptyMedia>
          <EmptyTitle className="text-sm">Sidebar unavailable</EmptyTitle>
          <EmptyDescription>{message}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => router.refresh()}
          >
            <RefreshCwIcon className="size-4" />
            Retry
          </Button>
        </EmptyContent>
      </Empty>
    </aside>
  );
}
