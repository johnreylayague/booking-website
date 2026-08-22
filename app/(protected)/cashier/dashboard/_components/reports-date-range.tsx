'use client';

import { useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import type { DateRange } from 'react-day-picker';
import { format, differenceInCalendarDays } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

/** yyyy-MM-dd → local Date (avoids the UTC shift of `new Date('2026-08-14')`). */
function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function daysAgo(days: number): Date {
  const d = startOfToday();
  d.setDate(d.getDate() - days);
  return d;
}

const PRESETS = [
  {
    label: 'Last 7 days',
    range: () => ({ from: daysAgo(7), to: startOfToday() }),
  },
  {
    label: 'Last 30 days',
    range: () => ({ from: daysAgo(30), to: startOfToday() }),
  },
  {
    label: 'Last 90 days',
    range: () => ({ from: daysAgo(90), to: startOfToday() }),
  },
  {
    label: 'This month',
    range: () => {
      const now = startOfToday();
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
    },
  },
  {
    label: 'Last month',
    range: () => {
      const now = startOfToday();
      return {
        from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        to: new Date(now.getFullYear(), now.getMonth(), 0),
      };
    },
  },
] as const;

export function ReportsDateRange({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const selected: DateRange = {
    from: parseISODate(from),
    to: parseISODate(to),
  };

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>(selected);

  function applyRange(range: DateRange) {
    if (!range.from || !range.to) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('from', toISODate(range.from));
    params.set('to', toISODate(range.to));
    setOpen(false);
    router.push(`${pathname}?${params.toString()}`);
  }

  function handleSelect(range: DateRange | undefined) {
    setDraft(range);
    // A range is only actionable once both ends are picked.
    if (range?.from && range.to) applyRange(range);
  }

  const dayCount = differenceInCalendarDays(selected.to!, selected.from!) + 1;
  const sameYear = selected.from!.getFullYear() === selected.to!.getFullYear();

  const activePreset = PRESETS.find((p) => {
    const r = p.range();
    return toISODate(r.from) === from && toISODate(r.to) === to;
  })?.label;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setDraft(selected);
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3">
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'h-10 justify-start gap-2.5 px-3 font-normal'
          )}
          aria-label="Change date range"
        >
          <CalendarIcon className="size-4 text-muted-foreground" aria-hidden />
          <span className="font-mono tabular-nums tracking-tight">
            {format(selected.from!, sameYear ? 'MMM d' : 'MMM d, yyyy')} –{' '}
            {format(selected.to!, 'MMM d, yyyy')}
          </span>
          <Separator orientation="vertical" className="h-4" />
          <span className="text-xs text-muted-foreground">
            {dayCount} day{dayCount === 1 ? '' : 's'}
          </span>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          className="w-auto flex-row items-stretch gap-0 p-0"
        >
          <div className="hidden w-40 shrink-0 flex-col gap-0.5 border-r p-2 sm:flex">
            <p className="px-2 py-1.5 text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Jump to
            </p>
            {PRESETS.map((p) => {
              const handleClick = () => applyRange(p.range());
              return (
                <Button
                  key={p.label}
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'justify-start font-normal',
                    activePreset === p.label && 'bg-accent font-medium'
                  )}
                  onClick={handleClick}
                >
                  {p.label}
                </Button>
              );
            })}
          </div>

          <div className="p-2">
            <Calendar
              mode="range"
              autoFocus
              selected={draft}
              onSelect={handleSelect}
              defaultMonth={selected.from}
              numberOfMonths={2}
              disabled={{ after: startOfToday() }}
              className="p-0 [--cell-size:--spacing(8)]"
            />
            <p className="px-1 pt-2 text-xs text-muted-foreground sm:hidden">
              Pick a start and end day.
            </p>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
