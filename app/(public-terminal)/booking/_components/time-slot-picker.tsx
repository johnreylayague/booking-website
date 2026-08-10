'use client';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

type Props = {
  courtUuid: string;
  openHour: number;
  closeHour: number;
  bookedHours: Set<number>;
  blockedHours: Set<number>;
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

export function TimeSlotPicker({
  courtUuid,
  openHour,
  closeHour,
  bookedHours,
  blockedHours,
  selectedHours,
  onChange,
}: Props) {
  const hours = [];
  for (let h = openHour; h < closeHour; h++) {
    hours.push(h);
  }

  return (
    <TooltipProvider delay={0}>
      <div className="flex flex-wrap gap-2">
        {hours.map((hour) => {
          const isSelected = selectedHours.includes(hour);
          const isBooked = bookedHours.has(hour);
          const isBlocked = blockedHours.has(hour);
          const isDisabled = isBooked || isBlocked;

          let variant: 'default' | 'outline' | 'secondary' | 'destructive' | 'ghost' | 'link' = 'outline';
          let className = '';
          let disabledReason: string | null = null;

          if (isSelected) {
            variant = 'default';
            className = 'bg-primary text-primary-foreground';
          } else if (isBooked) {
            variant = 'secondary';
            className = 'bg-destructive/10 text-destructive line-through cursor-not-allowed';
          } else if (isBlocked) {
            variant = 'secondary';
            className = 'bg-muted text-muted-foreground cursor-not-allowed';
            disabledReason = 'Blocked';
          }

          const handleClick = () => {
            if (!isDisabled) {
              onChange(toggleHour(hour, selectedHours, blockedHours));
            }
          };

          const button = (
            <Button
              key={hour}
              variant={variant}
              size="sm"
              className={className}
              disabled={isDisabled}
              onClick={handleClick}
              data-testid={`cashier-hour-slot-${courtUuid}-${hour}`}
            >
              {pad(hour)}:00
            </Button>
          );

          if (isDisabled && disabledReason) {
            return (
              <Tooltip key={hour}>
                <TooltipTrigger render={<div className="contents">{button}</div>} />
                <TooltipContent>
                  <p>{disabledReason}</p>
                </TooltipContent>
              </Tooltip>
            );
          }

          return <div key={hour}>{button}</div>;
        })}
      </div>
    </TooltipProvider>
  );
}
