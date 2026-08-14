'use client';

import { useTransition } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { addDays, format, startOfToday } from 'date-fns';
import { AlertTriangleIcon, Maximize2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface OutOfRangeBannerProps {
  count: number;
}

/**
 * Surfaces CONFIRMED bookings that exist on/after today but sit OUTSIDE the
 * cashier's current Upcoming window. Lets the cashier widen the range with
 * one click instead of guessing why their just-created booking isn't showing.
 *
 * Hidden when count is 0 — server only passes > 0 when the banner should
 * actually render.
 */
export function OutOfRangeBanner({ count }: OutOfRangeBannerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  if (count <= 0) return null;

  function widenToNext30Days() {
    const today = startOfToday();
    const newTo = addDays(today, 30);
    const params = new URLSearchParams(searchParams.toString());
    params.set('from', format(today, 'yyyy-MM-dd'));
    params.set('to', format(newTo, 'yyyy-MM-dd'));
    // Drop the page number — page 3 of one range is meaningless on another.
    params.delete('page');
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  const label =
    count === 1
      ? '1 confirmed booking is outside this range.'
      : `${count} confirmed bookings are outside this range.`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-chalk-amber/40 bg-chalk-amber/10 px-4 py-3"
    >
      <div className="flex items-start gap-2">
        <AlertTriangleIcon
          className="mt-0.5 size-4 shrink-0 text-chalk-amber"
          aria-hidden="true"
        />
        <div className="text-sm">
          <p className="font-medium text-foreground">{label}</p>
          <p className="text-xs text-muted-foreground">
            Widen the upcoming range to include them.
          </p>
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={widenToNext30Days}
        className="border-chalk-amber/60 hover:bg-chalk-amber/20"
      >
        <Maximize2Icon className="mr-1 size-3.5" aria-hidden="true" />
        Widen to next 30 days
      </Button>
    </div>
  );
}