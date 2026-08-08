import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function OperatingHoursTableSkeleton() {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Day</TableHead>
            <TableHead>Court</TableHead>
            <TableHead>Open Time</TableHead>
            <TableHead>Close Time</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 5 }).map((_, i) => {
  return (
            <TableRow key={i}>
              <TableCell>
                <Skeleton className="h-4 w-20" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-30" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-15" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-15" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-15" />
              </TableCell>
              <TableCell className="text-right">
                <Skeleton className="h-4 w-15 ml-auto" />
              </TableCell>
            </TableRow>
          );
})}
        </TableBody>
      </Table>
    </div>
  );
}
