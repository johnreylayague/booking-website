'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CheckIcon, XIcon } from 'lucide-react';
import type { CashierFilterFacets } from '@/data/booking-dto';

export type ChannelFilter = 'online' | 'walkin';

export interface ActiveFilters {
  channel?: ChannelFilter;
  statuses: BookingStatus[];
  courtIds: number[];
}

interface FilterStripProps {
  active: ActiveFilters;
  facets: CashierFilterFacets;
}

// Statuses offered in the filter strip. The "All" pseudo-pill at the start
// of each group represents the no-filter state and is auto-active whenever
// no specific pill in that group is selected.
const STATUS_OPTIONS: { value: BookingStatus; label: string }[] = [
  { value: BookingStatus.CONFIRMED, label: 'Confirmed' },
  { value: BookingStatus.CHECKED_IN, label: 'Checked-in' },
  { value: BookingStatus.NO_SHOW, label: 'No-show' },
  { value: BookingStatus.CANCELLED, label: 'Cancelled' },
  { value: BookingStatus.REFUNDED, label: 'Refunded' },
  { value: BookingStatus.COMPLETED, label: 'Completed' },
];

function LaneLights({ active }: { active: ActiveFilters }) {
  const segments: boolean[] = [
    Boolean(active.channel),
    active.statuses.length > 0,
    active.courtIds.length > 0,
  ];
  return (
    <div
      role="presentation"
      aria-hidden="true"
      className="relative mx-1 flex h-1.5 items-center"
    >
      {/* Baseline rail */}
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
      {segments.map((on, i) => {
        return (
          <span
            key={i}
            className={[
              'relative z-10 mx-0 h-1.5 w-1.5 rounded-full transition-colors',
              on ? 'bg-chalk-amber' : 'bg-muted-foreground/40',
            ].join(' ')}
          />
        );
      })}
    </div>
  );
}

function countBadge(count: number): string {
  if (count >= 100) return '99+';
  return String(count);
}

function FilterPill({
  label,
  count,
  active,
  onClick,
  variant = 'default',
}: {
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
  variant?: 'default' | 'all';
}) {
  const isAll = variant === 'all';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={count !== undefined ? `${label} ${countBadge(count)}` : label}
      className={[
        'inline-flex h-8 items-center gap-1.5 rounded-none border px-3 text-[13px] transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        active
          ? 'border-foreground bg-foreground font-semibold text-background shadow-md ring-1 ring-foreground/20 ring-offset-1 ring-offset-background'
          : isAll
            ? 'border-dashed border-border bg-bone/40 font-medium text-muted-foreground italic hover:border-foreground/40 hover:text-foreground hover:not-italic'
            : 'border-border bg-bone font-medium text-foreground hover:border-foreground/40',
      ].join(' ')}
    >
      {active && (
        <CheckIcon
          className="size-3.5 shrink-0"
          aria-hidden="true"
          strokeWidth={3}
        />
      )}
      <span className={active ? 'font-semibold' : 'font-medium'}>{label}</span>
      {count !== undefined && (
        <span
          className={[
            'font-mono text-[11px] tabular-nums',
            active ? 'text-background/70' : 'text-muted-foreground',
          ].join(' ')}
        >
          {countBadge(count)}
        </span>
      )}
    </button>
  );
}

export function FilterStrip({ active, facets }: FilterStripProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  function update(next: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value !== undefined && value !== '') {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    // Drop the page number — page 3 of one filter set is meaningless on
    // another. tab and pageSize are deliberately preserved.
    params.delete('page');
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function toggleChannel(value: ChannelFilter) {
    update({
      channel: active.channel === value ? undefined : value,
    });
  }

  function clearChannel() {
    update({ channel: undefined });
  }

  function toggleStatus(value: BookingStatus) {
    const isActive = active.statuses.includes(value);
    const next = isActive
      ? active.statuses.filter((s) => s !== value)
      : [...active.statuses, value];
    update({
      status: next.length > 0 ? next.join(',') : undefined,
    });
  }

  function clearStatus() {
    update({ status: undefined });
  }

  function toggleCourt(courtId: number) {
    const isActive = active.courtIds.includes(courtId);
    const next = isActive
      ? active.courtIds.filter((c) => c !== courtId)
      : [...active.courtIds, courtId];
    update({
      court: next.length > 0 ? next.join(',') : undefined,
    });
  }

  function clearCourt() {
    update({ court: undefined });
  }

  function clearFilters() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('channel');
    params.delete('status');
    params.delete('court');
    params.delete('page');
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  // Totals for the "All" pills — sum of all specific options in the group.
  const totalChannel = facets.channel.online + facets.channel.walkin;
  const totalStatus = Object.values(facets.status).reduce(
    (sum, n) => sum + n,
    0
  );
  const totalCourt = facets.courts.reduce((sum, c) => sum + c.count, 0);

  const hasAnyFilter =
    Boolean(active.channel) ||
    active.statuses.length > 0 ||
    active.courtIds.length > 0;

  const handleToggleOnline = () => toggleChannel('online');
  const handleToggleWalkin = () => toggleChannel('walkin');
  const handleToggleStatus = (value: BookingStatus) => () =>
    toggleStatus(value);
  const handleToggleCourt = (courtId: number) => () => toggleCourt(courtId);

  return (
    <div className="space-y-3">
      <LaneLights active={active} />

      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <FilterGroup label="Channel">
          <FilterPill
            label="All"
            count={totalChannel}
            active={!active.channel}
            onClick={clearChannel}
            variant="all"
          />
          <FilterPill
            label="Online"
            count={facets.channel.online}
            active={active.channel === 'online'}
            onClick={handleToggleOnline}
          />
          <FilterPill
            label="Walk-in"
            count={facets.channel.walkin}
            active={active.channel === 'walkin'}
            onClick={handleToggleWalkin}
          />
        </FilterGroup>

        <Separator orientation="vertical" className="h-12" />

        <FilterGroup label="Status">
          <FilterPill
            label="All"
            count={totalStatus}
            active={active.statuses.length === 0}
            onClick={clearStatus}
            variant="all"
          />
          {STATUS_OPTIONS.map((opt) => {
            return (
              <FilterPill
                key={opt.value}
                label={opt.label}
                count={facets.status[opt.value]}
                active={active.statuses.includes(opt.value)}
                onClick={handleToggleStatus(opt.value)}
              />
            );
          })}
        </FilterGroup>

        <Separator orientation="vertical" className="h-12" />

        <FilterGroup label="Court">
          <FilterPill
            label="All"
            count={totalCourt}
            active={active.courtIds.length === 0}
            onClick={clearCourt}
            variant="all"
          />
          {facets.courts.length === 0 ? (
            <span className="text-xs text-muted-foreground">No bookings</span>
          ) : (
            facets.courts.map((c) => {
              return (
                <FilterPill
                  key={c.courtId}
                  label={c.courtName}
                  count={c.count}
                  active={active.courtIds.includes(c.courtId)}
                  onClick={handleToggleCourt(c.courtId)}
                />
              );
            })
          )}
        </FilterGroup>
      </div>

      {hasAnyFilter && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            Filters narrow the table below.
          </span>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="text-muted-foreground"
                >
                  <XIcon className="mr-1 size-3.5" />
                  Clear filters
                </Button>
              }
            />
            <TooltipContent>
              <p>Reset channel, status, and court filters</p>
            </TooltipContent>
          </Tooltip>
        </div>
      )}
    </div>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-syne text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
