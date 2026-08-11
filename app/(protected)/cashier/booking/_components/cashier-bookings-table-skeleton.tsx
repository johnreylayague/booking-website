import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function CashierBookingsTableSkeleton() {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {Array.from({ length: 13 }).map((_, i) => {
  return (
            <TableHead key={i}>
              <Skeleton className="h-4 w-16" />
            </TableHead>
          );
})}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 8 }).map((_, i) => {
  return (
          <TableRow key={i}>
            {Array.from({ length: 13 }).map((__, j) => {
  return (
              <TableCell key={j}>
                <Skeleton className="h-4 w-full" />
              </TableCell>
            );
})}
          </TableRow>
        );
})}
      </TableBody>
    </Table>
  );
}
