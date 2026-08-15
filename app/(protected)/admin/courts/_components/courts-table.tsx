'use client';

import { Badge } from '@/components/ui/badge';
import {
  TableBody,
  TableCell,
  TableRow,
} from '@/components/ui/table';
import { CourtActionsCell } from './court-actions-cell';
import type { Court } from '@/lib/types';
import type { VenueOption } from '@/lib/queries/venue';
import type { SportTypeOption } from '@/lib/queries/sport-type';

interface CourtsTableProps {
  courts: Court[];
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
            {search
              ? `No courts found for "${search}"`
              : 'No courts found'}
          </TableCell>
        </TableRow>
      ) : (
        courts.map((court) => {
  return (
          <TableRow key={court.id} data-court-id={court.id}>
            <TableCell className="font-medium">{court.name}</TableCell>
            <TableCell>
              <Badge variant="outline">{court.sport}</Badge>
            </TableCell>
            <TableCell>
              {venues.find((v) => v.uuid === court.venueUuid)?.name ?? 'Unknown'}
            </TableCell>
            <TableCell>${court.pricePerHour.toFixed(2)}/hr</TableCell>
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
