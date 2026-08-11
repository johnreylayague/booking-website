'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { getHourPht } from '@/lib/operating-hours';

type CourtStatus = 'available' | 'booked' | 'in-use' | 'maintenance';

function deriveStatus(args: {
  operatingHours: { openTime: Date; closeTime: Date; closed: boolean }[];
  existingBookings: { startTime: Date; endTime: Date }[];
  blockedSlots: { time: Date }[];
  now: Date;
}): CourtStatus {
  const { operatingHours, existingBookings, blockedSlots, now } = args;
  const oh = operatingHours[0];
  if (!oh || oh.closed) return 'maintenance';

  const nowHour = getHourPht(now);
  const open = getHourPht(oh.openTime);
  const close = getHourPht(oh.closeTime);

  // Outside operating hours
  if (!oh.closed && (nowHour < open || nowHour >= close)) return 'maintenance';

  // In-use check: now is inside any booking range
  const isInUse = existingBookings.some((b) => {
    const s = getHourPht(b.startTime);
    const e = getHourPht(b.endTime);
    return nowHour >= s && nowHour < e;
  });
  if (isInUse) return 'in-use';

  // Count free hours
  const bookedHours = new Set<number>();
  existingBookings.forEach((b) => {
    for (let h = getHourPht(b.startTime); h < getHourPht(b.endTime); h++) {
      bookedHours.add(h);
    }
  });
  const blockedHours = new Set<number>();
  blockedSlots.forEach((b) => blockedHours.add(getHourPht(b.time)));
  let free = 0;
  for (let h = open; h < close; h++) {
    if (!bookedHours.has(h) && !blockedHours.has(h)) free++;
  }
  if (free === 0) return 'booked';
  return 'available';
}

const statusVariant: Record<CourtStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  available: 'default',
  booked: 'outline',
  'in-use': 'secondary',
  maintenance: 'destructive',
};

const statusLabel: Record<CourtStatus, string> = {
  available: 'Available',
  booked: 'Fully Booked',
  'in-use': 'In Use',
  maintenance: 'Maintenance',
};

const maintenanceReason = 'Court is not available today.';

type CourtGridProps = {
  courts: {
    id: number;
    uuid: string;
    name: string;
    sportType: { name: string };
    operatingHours: { openTime: Date; closeTime: Date; closed: boolean }[];
    pricePerHour: unknown;
  }[];
  existingBookings: { startTime: Date; endTime: Date; courtId: number }[];
  blockedSlots: { time: Date; courtId: number }[];
  selectedCourtUuid: string | null;
  onSelectCourt: (uuid: string) => void;
};

export function CourtGrid({
  courts,
  existingBookings,
  blockedSlots,
  selectedCourtUuid,
  onSelectCourt,
}: CourtGridProps) {
  const now = new Date();

  return (
    <TooltipProvider delay={0}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {courts.map((court) => {
          const courtBookings = existingBookings.filter((b) => b.courtId === court.id);
          const courtBlocked = blockedSlots.filter((b) => b.courtId === court.id);

          const status = deriveStatus({
            operatingHours: court.operatingHours,
            existingBookings: courtBookings,
            blockedSlots: courtBlocked,
            now,
          });

          const open = getHourPht(court.operatingHours[0]?.openTime) ?? 0;
          const close = getHourPht(court.operatingHours[0]?.closeTime) ?? 0;
          const totalSlots = Math.max(0, close - open);
          const bookedCount = courtBookings.reduce((acc, b) => {
            const s = getHourPht(b.startTime);
            const e = getHourPht(b.endTime);
            return acc + (e - s);
          }, 0);
          const blockedCount = courtBlocked.length;
          const freeHours = Math.max(0, totalSlots - bookedCount - blockedCount);
          const hasFreeHours = freeHours > 0;

          const isSelected = selectedCourtUuid === court.uuid;

          const card = (
            <Card
              data-testid={`cashier-court-card-${court.uuid}`}
              className={
                isSelected
                  ? 'ring-2 ring-primary'
                  : hasFreeHours
                    ? 'cursor-pointer hover:ring-1 hover:ring-primary/50'
                    : ''
              }
              aria-disabled={!hasFreeHours}
              onClick={() => hasFreeHours && onSelectCourt(court.uuid)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-semibold leading-tight">
                    {court.name}
                  </CardTitle>
                  <Badge variant="outline" className="shrink-0 text-xs">
                    {court.sportType.name}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge
                  variant={statusVariant[status]}
                  data-testid={`cashier-court-status-${status}`}
                  className="capitalize"
                >
                  {statusLabel[status]}
                </Badge>
                {(status === 'in-use' || status === 'booked') && (
                  <p
                    data-testid="cashier-court-free-hours-hint"
                    className="text-xs text-muted-foreground"
                  >
                    {freeHours} hrs free today
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  ₱{Number(court.pricePerHour).toFixed(2)} / hour
                </p>
              </CardContent>
            </Card>
          );

          if (status === 'maintenance' || !hasFreeHours) {
            return (
              <Tooltip key={court.uuid}>
                <TooltipTrigger render={<div className="contents">{card}</div>} />
                <TooltipContent>
                  <p>{maintenanceReason}</p>
                </TooltipContent>
              </Tooltip>
            );
          }

          return <div key={court.uuid}>{card}</div>;
        })}
      </div>
    </TooltipProvider>
  );
}
