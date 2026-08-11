'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { CheckIcon, MoonIcon, SunIcon, SunriseIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

type Props = {
  courtUuid: string;
  courtName: string;
  openHour: number;
  closeHour: number;
  bookedHours: Set<number>;
  blockedHours: Set<number>;
  pastHours?: Set<number>;
  selectedHours: number[];
  onChange: (hours: number[]) => void;
};

function toggleHour(hour: number, current: number[], blockedHours: Set<number>): number[] {
  // Deselect
  if (current.includes(hour)) {
    return current.filter((h) => h !== hour).sort((a, b) => a - b);
  }
  // Empty → start
  if (current.length === 0) return [hour];

  const min = Math.min(...current);
  const max = Math.max(...current);

  // Adjacent extension downward — skip-blocked rule
  if (hour === min - 1) {
    for (let h = hour + 1; h < min; h++) {
      if (blockedHours.has(h)) return [hour];
    }
    return [hour, ...current];
  }

  // Adjacent extension upward — skip-blocked rule
  if (hour === max + 1) {
    for (let h = max + 1; h < hour; h++) {
      if (blockedHours.has(h)) return [hour];
    }
    return [...current, hour];
  }

  // Non-adjacent → replace
  return [hour];
}

type Period = {
  key: 'morning' | 'afternoon' | 'evening';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  // PHT hour ranges belonging to each period. Bands align with the default operating window of 06:00–22:00 PHT.
  hours: readonly number[];
};

const PERIODS: readonly Period[] = [
  { key: 'morning', label: 'Morning', icon: SunriseIcon, hours: [6, 7, 8, 9, 10, 11] },
  { key: 'afternoon', label: 'Afternoon', icon: SunIcon, hours: [12, 13, 14, 15, 16, 17] },
  { key: 'evening', label: 'Evening', icon: MoonIcon, hours: [18, 19, 20, 21] },
];

function SlotButton({
  hour,
  isSelected,
  isBooked,
  isBlocked,
  isPast,
  onClick,
  testId,
}: {
  hour: number;
  isSelected: boolean;
  isBooked: boolean;
  isBlocked: boolean;
  isPast: boolean;
  onClick: () => void;
  testId: string;
}) {
  const isDisabled = isBooked || isBlocked || isPast;

  const button = (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      data-testid={testId}
      aria-pressed={isSelected}
      className={cn(
        'group relative flex h-12 w-full flex-col items-center justify-center rounded-md border text-sm font-medium transition-all outline-none',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        isSelected &&
          'border-primary bg-primary text-primary-foreground shadow-sm hover:bg-primary/90',
        !isSelected &&
          !isDisabled &&
          'border-border bg-background text-foreground hover:border-primary/50 hover:bg-accent',
        isBooked &&
          'cursor-not-allowed border-border/50 bg-muted/50 text-muted-foreground line-through',
        isBlocked &&
          'cursor-not-allowed border-border/50 bg-muted/30 text-muted-foreground/70',
        isPast &&
          !isBooked &&
          !isBlocked &&
          'cursor-not-allowed border-border/50 bg-muted/30 text-muted-foreground/70',
      )}
    >
      {isSelected && (
        <CheckIcon
          aria-hidden
          className="absolute right-1 top-1 size-3.5"
        />
      )}
      <span className="tabular-nums">{pad(hour)}:00</span>
    </button>
  );

  if (isBlocked) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="block">{button}</span>} />
        <TooltipContent>
          <p>Blocked</p>
        </TooltipContent>
      </Tooltip>
    );
  }
  if (isPast && !isBooked && !isBlocked) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="block">{button}</span>} />
        <TooltipContent>
          <p>Past</p>
        </TooltipContent>
      </Tooltip>
    );
  }
  return button;
}

export function TimeSlotPicker({
  courtUuid,
  courtName,
  openHour,
  closeHour,
  bookedHours,
  blockedHours,
  pastHours,
  selectedHours,
  onChange,
}: Props) {
  const handleClick = (hour: number) => {
    onChange(toggleHour(hour, selectedHours, blockedHours));
  };

  // Split operating hours into periods so the grid renders one tidy section
  // per part of the day instead of one long strip.
  const periodSections = PERIODS.map((period) => {
    const slots = period.hours
      .filter((h) => h >= openHour && h < closeHour)
      .map((hour) => {
        const isSelected = selectedHours.includes(hour);
        const isBooked = bookedHours.has(hour);
        const isBlocked = blockedHours.has(hour);
        const isPast = (pastHours ?? new Set()).has(hour);
        return (
          <SlotButton
            key={hour}
            hour={hour}
            isSelected={isSelected}
            isBooked={isBooked}
            isBlocked={isBlocked}
            isPast={isPast}
            testId={`cashier-hour-slot-${courtUuid}-${hour}`}
            onClick={() => handleClick(hour)}
          />
        );
      });
    return { ...period, slots };
  }).filter((section) => section.slots.length > 0);

  const totalSlots = periodSections.reduce((acc, s) => acc + s.slots.length, 0);
  const bookedCount = [...bookedHours].filter((h) => h >= openHour && h < closeHour).length;
  const blockedCount = [...blockedHours].filter((h) => h >= openHour && h < closeHour).length;
  const availableCount = totalSlots - bookedCount - blockedCount;

  return (
    <TooltipProvider delay={0}>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="text-base" data-testid="cashier-picker-card-title">{courtName}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Open today {pad(openHour)}:00 – {pad(closeHour)}:00 · click consecutive hours to build a booking range.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="rounded-full bg-muted px-2 py-0.5 font-medium tabular-nums">
              {availableCount} free
            </span>
            {bookedCount > 0 && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground tabular-nums">
                {bookedCount} booked
              </span>
            )}
            {blockedCount > 0 && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground tabular-nums">
                {blockedCount} blocked
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {periodSections.map((section) => {
            const Icon = section.icon;
            return (
              <div key={section.key}>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Icon className="size-3.5" aria-hidden />
                  <span>{section.label}</span>
                  <span className="ml-1 text-muted-foreground/60">·</span>
                  <span className="text-muted-foreground/60 tabular-nums">
                    {pad(section.hours[0])}:00 – {pad(section.hours[section.hours.length - 1] + 1)}:00
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {section.slots}
                </div>
              </div>
            );
          })}
          {periodSections.length === 0 && (
            <div className="rounded-md border border-dashed border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
              No time slots available for this court today.
            </div>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
