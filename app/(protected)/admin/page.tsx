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
import { getAdminDashboardDataAction } from '@/lib/actions/admin-actions';
import { StatCard } from './_components/stat-card';
import { getStatusBadgeVariant } from './_lib/status-badge';

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardDataAction();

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
