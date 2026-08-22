'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  getHourPhtFromTime,
  getCurrentPhtHour,
} from '@/utils/operating-hours-pht';

type CourtStatus =
  'available' | 'booked' | 'in-use' | 'closed' | 'outside-hours';

function deriveStatus(args: {
  operatingHours: { availableHours: number[]; closed: boolean }[];
  existingBookings: { startTime: Date; endTime: Date }[];
  blockedSlots: { time: Date }[];
}): CourtStatus {
  const { operatingHours, existingBookings, blockedSlots } = args;
  const oh = operatingHours[0];
  if (!oh || oh.closed || oh.availableHours.length === 0) return 'closed';

  const nowHour = getCurrentPhtHour();
  const available = new Set(oh.availableHours);

  // Outside operating hours
  if (!available.has(nowHour)) return 'outside-hours';

  // In-use check: now is inside any booking range
  const isInUse = existingBookings.some((b) => {
    const s = getHourPhtFromTime(b.startTime);
    const e = getHourPhtFromTime(b.endTime);
    return nowHour >= s && nowHour < e;
  });
  if (isInUse) return 'in-use';

  // Count free hours
  const bookedHours = new Set<number>();
  existingBookings.forEach((b) => {
    for (
      let h = getHourPhtFromTime(b.startTime);
      h < getHourPhtFromTime(b.endTime);
      h++
    ) {
      bookedHours.add(h);
    }
  });
  const blockedHours = new Set<number>();
  blockedSlots.forEach((b) => blockedHours.add(getHourPhtFromTime(b.time)));
  let free = 0;
  for (const h of oh.availableHours) {
    if (!bookedHours.has(h) && !blockedHours.has(h)) free++;
  }
  if (free === 0) return 'booked';
  return 'available';
}

const statusVariant: Record<
  CourtStatus,
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  available: 'default',
  booked: 'outline',
  'in-use': 'secondary',
  closed: 'secondary',
  'outside-hours': 'outline',
};

const statusLabel: Record<CourtStatus, string> = {
  available: 'Available',
  booked: 'Fully Booked',
  'in-use': 'In Use',
  closed: 'Closed',
  'outside-hours': 'Outside hours',
};

const closedReason = 'This court is closed today.';
const outsideHoursReason = (firstHour: number): string =>
  `Court opens at ${String(firstHour).padStart(2, '0')}:00.`;

type CourtGridProps = {
  courts: {
    id: number;
    uuid: string;
    name: string;
    sportType: { name: string };
    operatingHours: { availableHours: number[]; closed: boolean }[];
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
  return (
    <TooltipProvider delay={0}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {courts.map((court) => {
          const courtBookings = existingBookings.filter(
            (b) => b.courtId === court.id
          );
          const courtBlocked = blockedSlots.filter(
            (b) => b.courtId === court.id
          );

          const status = deriveStatus({
            operatingHours: court.operatingHours,
            existingBookings: courtBookings,
            blockedSlots: courtBlocked,
          });

          const availableHours = court.operatingHours[0]?.availableHours ?? [];
          const totalSlots = availableHours.length;
          const bookedCount = courtBookings.reduce((acc, b) => {
            const s = getHourPhtFromTime(b.startTime);
            const e = getHourPhtFromTime(b.endTime);
            return acc + (e - s);
          }, 0);
          const blockedCount = courtBlocked.length;
          const freeHours = Math.max(
            0,
            totalSlots - bookedCount - blockedCount
          );
          const hasFreeHours = freeHours > 0;

          const isSelected = selectedCourtUuid === court.uuid;

          const handleSelect = () => {
            // Allow selection when the court is bookable at all today —
            // `outside-hours` just means "venue isn't open right now",
            // but later slots today can still be picked. `closed` and
            // no-free-hours are genuinely unselectable.
            if (status === 'closed') return;
            if (!hasFreeHours) return;
            onSelectCourt(court.uuid);
          };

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
              onClick={handleSelect}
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

          if (
            status === 'closed' ||
            status === 'outside-hours' ||
            !hasFreeHours
          ) {
            const reason =
              status === 'closed'
                ? closedReason
                : status === 'outside-hours'
                  ? outsideHoursReason(availableHours[0] ?? 0)
                  : 'No free hours today.';
            // Render the Card as the tooltip trigger directly — passing a
            // `display: contents` wrapper makes its bounding rect collapse to
            // (0,0), which causes floating-ui to anchor the popup at the
            // viewport edge instead of the card.
            return (
              <Tooltip key={court.uuid}>
                <TooltipTrigger render={card} />
                <TooltipContent>
                  <p>{reason}</p>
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
