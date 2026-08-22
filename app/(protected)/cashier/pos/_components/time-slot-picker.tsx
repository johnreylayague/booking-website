'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { pad2 } from '@/utils/number-format';

type Props = {
  courtUuid: string;
  courtName: string;
  availableHours: number[];
  bookedHours: Set<number>;
  blockedHours: Set<number>;
  pastHours?: Set<number>;
  selectedHours: number[];
  onChange: (hours: number[]) => void;
};

function toggleHour(
  hour: number,
  current: number[],
  blockedHours: Set<number>
): number[] {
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
          'cursor-not-allowed border-border/50 bg-muted/30 text-muted-foreground/70'
      )}
    >
      {isSelected && (
        <CheckIcon aria-hidden className="absolute right-1 top-1 size-3.5" />
      )}
      <span className="tabular-nums">{pad2(hour)}:00</span>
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
  availableHours,
  bookedHours,
  blockedHours,
  pastHours,
  selectedHours,
  onChange,
}: Props) {
  const handleClick = (hour: number) => {
    onChange(toggleHour(hour, selectedHours, blockedHours));
  };

  // Flat grid of every available hour.
  const slots: React.ReactNode[] = [];
  for (const hour of availableHours) {
    const isSelected = selectedHours.includes(hour);
    const isBooked = bookedHours.has(hour);
    const isBlocked = blockedHours.has(hour);
    const isPast = (pastHours ?? new Set()).has(hour);
    const handleSlotClick = () => handleClick(hour);
    slots.push(
      <SlotButton
        key={hour}
        hour={hour}
        isSelected={isSelected}
        isBooked={isBooked}
        isBlocked={isBlocked}
        isPast={isPast}
        testId={`cashier-hour-slot-${courtUuid}-${hour}`}
        onClick={handleSlotClick}
      />
    );
  }

  const totalSlots = slots.length;
  const bookedCount = [...bookedHours].filter((h) =>
    availableHours.includes(h)
  ).length;
  const blockedCount = [...blockedHours].filter((h) =>
    availableHours.includes(h)
  ).length;
  const availableCount = totalSlots - bookedCount - blockedCount;

  const firstHour = availableHours[0] ?? 0;
  const lastHour = availableHours[availableHours.length - 1] ?? 0;

  return (
    <TooltipProvider delay={0}>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle
              className="text-base"
              data-testid="cashier-picker-card-title"
            >
              {courtName}
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Open today {pad2(firstHour)}:00 – {pad2(lastHour + 1)}:00 · click
              consecutive hours to build a booking range.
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
          {slots.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
              {slots}
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
              No time slots available for this court today.
            </div>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
