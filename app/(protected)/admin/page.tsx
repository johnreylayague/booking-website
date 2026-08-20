import { format } from 'date-fns';
import {
  CalendarIcon,
  DollarSignIcon,
  LayoutGridIcon,
  ListOrderedIcon,
} from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getAdminDashboardData } from '@/services/booking-service';
import { ForbiddenPageError, SessionExpiredError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import { StatCard } from './_components/stat-card';
import { getStatusBadgeVariant } from './_lib/status-badge';

export default async function AdminDashboardPage() {
  const result = await getAdminDashboardData();

  // Discriminated union narrowing — mirrors layered-architecture.md pattern.
  if (result.type === ActionResult.UNAUTHORIZED) {
    // Throw typed error so error.tsx can branch on error.name and render
    // "Session expired" with a "Sign in again" link (no retry — would fail the
    // same way).
    throw new SessionExpiredError(result.message);
  }
  if (result.type === ActionResult.FORBIDDEN) {
    // Throw typed error so error.tsx can branch on error.name and render
    // "Access denied" with a "Go home" link (no retry — permission won't change).
    throw new ForbiddenPageError(result.message);
  }
  if (result.type === ActionResult.UNEXPECTED) {
    // Throw with result.message so error.tsx logs the real reason to the
    // server console and shows "Try Again" for potentially-transient failures.
    throw new Error(result.message);
  }

  // ─── Simulate errors — uncomment to test error boundary UI ───
  // throw new SessionExpiredError('Session expired. Please sign in again.');
  // throw new ForbiddenPageError("You don't have access to this page.");
  // throw new Error('An unexpected error occurred. Please try again.');
  // NOTE: test will fail while any of the above are uncommented.
  // ─────────────────────────────────────────────────────────────

  const { data } = result;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your court booking system
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Today's Bookings"
          value={data.todaysBookings}
          subtitle={`${format(new Date(), 'MMMM d, yyyy')}`}
          icon={CalendarIcon}
        />
        <StatCard
          title="Today's Revenue"
          value={`$${data.todaysRevenue.toFixed(2)}`}
          subtitle="From today's bookings"
          icon={DollarSignIcon}
        />
        <StatCard
          title="Total Courts"
          value={data.totalCourts}
          subtitle={`${data.totalCourts} total`}
          icon={LayoutGridIcon}
        />
        <StatCard
          title="Upcoming Bookings"
          value={data.upcomingBookings}
          subtitle="Confirmed future bookings"
          icon={ListOrderedIcon}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Bookings</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Court</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recentBookings.map((booking) => {
                return (
                  <TableRow key={booking.id}>
                    <TableCell className="font-medium">
                      {booking.referenceNumber}
                    </TableCell>
                    <TableCell>{booking.courtName}</TableCell>
                    <TableCell>
                      {format(new Date(booking.date), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>${booking.total.toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(booking.status)}>
                        {booking.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
