'use client';

import {
  TableBody,
  TableCell,
  TableRow,
} from '@/components/ui/table';
import { VenueActionsCell } from './venue-actions-cell';
import type { Venue } from '@/lib/queries/venue';

interface VenuesTableProps {
  venues: Venue[];
  search: string;
}

export function VenuesTable({ venues, search }: VenuesTableProps) {
  return (
    <TableBody>
      {venues.length === 0 ? (
        <TableRow>
          <TableCell colSpan={5} className="h-24 text-center">
            {search
              ? `No venues found for "${search}"`
              : 'No venues found'}
          </TableCell>
        </TableRow>
      ) : (
        venues.map((venue) => {
  return (
          <TableRow key={venue.id}>
            <TableCell className="font-medium">{venue.name}</TableCell>
            <TableCell>{venue.address}</TableCell>
            <TableCell>{venue.location}</TableCell>
            <TableCell>{venue.courtCount}</TableCell>
            <TableCell className="text-right">
              <VenueActionsCell venue={venue} />
            </TableCell>
          </TableRow>
        );
})
      )}
    </TableBody>
  );
}
