import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddCourtDialog } from './_components/add-court-dialog';
import { CourtActionsCell } from './_components/court-actions-cell';
import { getCourts } from '@/lib/queries/court';
import { getVenues } from '@/lib/queries/venue';
import { getSportTypes } from '@/lib/queries/sport-type';
import { withErrorHandling } from '@/lib/queries/errors';

export default async function AdminCourtsPage() {
  const [courts, venues, sportTypes] = await Promise.all([
    withErrorHandling(getCourts, 'getCourts'),
    withErrorHandling(getVenues, 'getVenues'),
    withErrorHandling(getSportTypes, 'getSportTypes'),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Courts</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove courts from your venues
          </p>
        </div>

        <AddCourtDialog venues={venues} sportTypes={sportTypes} />
      </div>
    
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Sport</TableHead>
            <TableHead>Venue</TableHead>
            <TableHead>Price</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {courts.map((court) => (
            <TableRow key={court.id}>
              <TableCell className="font-medium">{court.name}</TableCell>
              <TableCell>
                <Badge variant="outline">{court.sport}</Badge>
              </TableCell>
              <TableCell>
                {venues.find((v) => v.uuid === court.venueUuid)?.name ||
                  'Unknown'}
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
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
