import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DAYS } from '@/constants/booking';
import { AddOperatingHoursDialog } from './add-operating-hours-dialog';
import { OperatingHoursDayActions } from './operating-hours-day-actions';
import type { OperatingHoursByCourtDTO } from '@/lib/queries/operating-hours';

interface OperatingHoursCardProps {
  courtData: OperatingHoursByCourtDTO;
  courts: { uuid: string; name: string }[];
}

export function OperatingHoursCard({ courtData, courts }: OperatingHoursCardProps) {
  const { courtUuid, courtName, hours } = courtData;

  // Build a lookup by dayOfWeek for O(1) access
  const hoursByDay = new Map(hours.map((h) => [h.dayOfWeek, h]));

  // Determine if this card is "empty" (no hours at all)
  const isEmpty = hours.length === 0;

  return (
    <Card aria-label={`Operating hours for ${courtName}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">{courtName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center py-6 text-center gap-3">
            <p className="text-sm text-muted-foreground">No hours set</p>
            <AddOperatingHoursDialog
              courts={courts}
              defaultCourtUuid={courtUuid}
              defaultDayOfWeek={1}
              triggerLabel="Set hours"
              triggerVariant="default"
            />
          </div>
        ) : (
          <ul className="space-y-1">
            {DAYS.map((day, dayIndex) => {
              const dayHour = hoursByDay.get(dayIndex);
              if (dayHour) {
                return (
                  <li
                    key={dayIndex}
                    className="grid grid-cols-[6rem_1fr_auto] items-center gap-2 py-1"
                  >
                    <span className="text-sm font-medium text-muted-foreground">
                      {day}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={dayHour.closed ? 'destructive' : 'outline'}
                        className="tabular-nums"
                      >
                        {dayHour.closed
                          ? 'Closed'
                          : `${dayHour.openTime} – ${dayHour.closeTime}`}
                      </Badge>
                    </div>
                    <OperatingHoursDayActions
                      operatingHour={dayHour}
                      courts={courts}
                    />
                  </li>
                );
              }
              // Day not set
              return (
                <li
                  key={dayIndex}
                  className="grid grid-cols-[6rem_1fr_auto] items-center gap-2 py-1"
                >
                  <span className="text-sm font-medium text-muted-foreground">
                    {day}
                  </span>
                  <span className="text-sm text-muted-foreground">Not set</span>
                  <AddOperatingHoursDialog
                    courts={courts}
                    defaultCourtUuid={courtUuid}
                    defaultDayOfWeek={dayIndex}
                    triggerLabel={`Add ${day}`}
                    triggerVariant="ghost"
                    size="icon-sm"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
