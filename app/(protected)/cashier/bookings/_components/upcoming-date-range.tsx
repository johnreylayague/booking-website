'use client';

import { useState, useTransition } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { addDays, format, startOfToday, startOfWeek } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { type DateRange } from 'react-day-picker';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

// Quick presets next to the calendar — covers the most common operational
// scopes without making cashiers fiddle with a 2-month grid. The Today
// anchor is `startOfToday()` so presets always read as "from right now"
// rather than "from midnight"; matches the cashier's mental model.
const PRESETS: { label: string; days: number }[] = [
  { label: 'Next 7 days', days: 7 },
  { label: 'Next 30 days', days: 30 },
  { label: 'Next 90 days', days: 90 },
];

function parseISODate(value: string): Date {
  // yyyy-MM-dd → local Date (avoids the UTC shift of `new Date('2026-08-14')`).
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function UpcomingDateRange({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const today = startOfToday();
  // Server always passes valid ISO dates for from/to (defaults if the URL
  // had missing/invalid values), so the parsed Date objects are non-null
  // at runtime. Narrow once so the rest of the component doesn't have to.
  const fromDate = parseISODate(from);
  const toDate = parseISODate(to);
  const selected: DateRange = { from: fromDate, to: toDate };

  function applyRange(range: DateRange | undefined) {
    if (!range?.from || !range.to) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('from', format(range.from, 'yyyy-MM-dd'));
    params.set('to', format(range.to, 'yyyy-MM-dd'));
    // Re-paginate when the window changes — page 3 of one range is meaningless
    // on another. tab, channel, status, court, and pageSize are preserved.
    params.delete('page');
    setOpen(false);
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  const dayCount =
    Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1;

  return (
    <Field className="w-full max-w-xs">
      <FieldLabel>Upcoming range</FieldLabel>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              className="w-full justify-start px-2.5 font-normal"
            >
              <CalendarIcon className="mr-2 size-4 text-muted-foreground" />
              <span className="font-mono text-sm tabular-nums tracking-tight">
                {format(fromDate, 'LLL d')}
                <span className="mx-1 text-muted-foreground">→</span>
                {format(toDate, 'LLL d, yyyy')}
              </span>
              <span className="ml-2 text-xs text-muted-foreground">
                {dayCount} day{dayCount === 1 ? '' : 's'}
              </span>
            </Button>
          }
        />
        <PopoverContent className="w-auto p-0" align="start">
          <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start">
            <div className="flex shrink-0 flex-col gap-1 sm:w-44">
              <span className="px-2 py-1 font-syne text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Jump to
              </span>
              {PRESETS.map((p) => {
                const handleClick = () =>
                  applyRange({ from: today, to: addDays(today, p.days) });
                return (
                  <Button
                    key={p.label}
                    variant="ghost"
                    size="sm"
                    className="justify-start font-normal"
                    onClick={handleClick}
                  >
                    {p.label}
                  </Button>
                );
              })}
              <Button
                variant="ghost"
                size="sm"
                className="justify-start font-normal"
                onClick={() => {
                  const start = startOfWeek(today, { weekStartsOn: 1 });
                  applyRange({ from: start, to: addDays(start, 6) });
                }}
              >
                This week
              </Button>
            </div>

            <Calendar
              mode="range"
              autoFocus
              defaultMonth={fromDate}
              selected={selected}
              onSelect={applyRange}
              disabled={{ before: today }}
              numberOfMonths={2}
              className="p-2 [--cell-size:--spacing(9)]"
            />
          </div>
        </PopoverContent>
      </Popover>
    </Field>
  );
}
