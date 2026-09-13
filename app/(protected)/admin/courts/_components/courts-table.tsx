'use client';

import { Badge } from '@/components/ui/badge';
import { TableBody, TableCell, TableRow } from '@/components/ui/table';
import { CourtActionsCell } from './court-actions-cell';
import type { CourtDTO } from '@/data/court-dto';
import type { VenueOption } from '@/data/venue-dto';
import type { SportTypeOption } from '@/data/sport-type-dto';
import { formatPeso } from '@/utils/date-format';

interface CourtsTableProps {
  courts: CourtDTO[];
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  search: string;
}

export function CourtsTable({
  courts,
  venues,
  sportTypes,
  search,
}: CourtsTableProps) {
  return (
    <TableBody>
      {courts.length === 0 ? (
        <TableRow>
          <TableCell colSpan={5} className="h-24 text-center">
            {search ? `No courts found for "${search}"` : 'No courts found'}
          </TableCell>
        </TableRow>
      ) : (
        courts.map((court) => {
          return (
            <TableRow key={court.uuid} data-court-id={court.uuid}>
              <TableCell className="font-medium">{court.name}</TableCell>
              <TableCell>
                <Badge variant="outline">{court.sport}</Badge>
              </TableCell>
              <TableCell>
                {venues.find((v) => v.uuid === court.venueUuid)?.name ??
                  'Unknown'}
              </TableCell>
              <TableCell>{formatPeso(court.pricePerHour)}/hr</TableCell>
              <TableCell className="text-right">
                <CourtActionsCell
                  court={court}
                  venues={venues}
                  sportTypes={sportTypes}
                />
              </TableCell>
            </TableRow>
          );
        })
      )}
    </TableBody>
  );
}
