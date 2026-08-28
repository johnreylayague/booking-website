import { format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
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
import { ActionResult } from '@/utils/action-result';
import { LOGIN_ROUTES } from '@/constants/routes';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { StatCard } from './_components/stat-card';
import { getStatusBadgeVariant } from './_lib/status-badge';

// Login route for the admin prefix — typed lookup of the existing constant.
// Resolves to `/auth/admin/login` (constants/routes.ts:19). Kept inline to avoid
// importing PROTECTED_PREFIXES just for this one access.
const ADMIN_LOGIN_HREF = LOGIN_ROUTES['/admin'];

export default async function AdminDashboardPage() {
  const result = await getAdminDashboardData();

  // Per-case UI rendered inline (no throw, no error.tsx). See
  // docs/notes/error-ui-pattern.md for why we switch instead of throwing.
  if (result.type === ActionResult.UNAUTHORIZED) {
    // Reachable only if the session expires between the layout's
    // requirePageAccess and this call. Layout normally redirects first.
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    // Defensive — layout redirects on FORBIDDEN. Kept for contract drift.
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }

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
          subtitle={`${format(new TZDate(new Date(), TIME_ZONE), 'MMMM d, yyyy')}`}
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
                  <TableRow key={booking.uuid}>
                    <TableCell className="font-medium">
                      {booking.referenceNumber}
                    </TableCell>
                    <TableCell>{booking.courtName}</TableCell>
                    <TableCell>
                      {format(
                        new TZDate(booking.date, TIME_ZONE),
                        'MMM d, yyyy'
                      )}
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
