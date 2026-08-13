'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CalendarIcon } from 'lucide-react';

export function ReportsDateRange({
  from,
  to,
}: {
  from: string;
  to: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function applyRange(newFrom: string, newTo: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('from', newFrom);
    params.set('to', newTo);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="flex items-center gap-2">
        <CalendarIcon className="size-4 text-muted-foreground" />
        <span className="text-sm font-medium">Date range:</span>
      </div>
      <Input
        type="date"
        value={from}
        onChange={(e) => applyRange(e.target.value, to)}
        className="w-[160px]"
        aria-label="From date"
      />
      <span className="text-muted-foreground">to</span>
      <Input
        type="date"
        value={to}
        onChange={(e) => applyRange(from, e.target.value)}
        className="w-[160px]"
        aria-label="To date"
      />
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          const today = new Date().toISOString().split('T')[0];
          const from30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
            .toISOString()
            .split('T')[0];
          applyRange(from30, today);
        }}
      >
        Last 30 days
      </Button>
    </div>
  );
}
