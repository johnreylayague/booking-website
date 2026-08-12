import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DAYS } from '@/constants/booking';
import { OperatingHoursEditButton } from './operating-hours-edit-button';
import { formatSlotLabel } from '@/lib/queries/operating-hours';
import type { OperatingHoursByCourtDTO } from '@/lib/queries/operating-hours';

interface OperatingHoursCardProps {
  courtData: OperatingHoursByCourtDTO;
}

export function OperatingHoursCard({ courtData }: OperatingHoursCardProps) {
  const { courtName, hours } = courtData;

  return (
    <Card aria-label={`Operating hours for ${courtName}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">{courtName}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {hours.map((h) => {
            return (
              <li
                key={h.dayOfWeek}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    {DAYS[h.dayOfWeek]}
                  </span>
                  <span
                    className={`text-xs tabular-nums ${
                      h.closed || h.hours.length === 0 ? 'text-destructive' : 'text-muted-foreground'
                    }`}
                  >
                    {h.closed || h.hours.length === 0
                      ? 'Closed all day'
                      : formatSlotLabel(h.hours)}
                  </span>
                </div>
                <OperatingHoursEditButton operatingHour={h} />
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
