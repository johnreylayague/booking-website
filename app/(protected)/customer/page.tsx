import Link from 'next/link';
import { SearchIcon, UserIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getCustomerDashboardData } from '@/services/customer-dashboard-service';
import { NextBookingCard } from './_components/next-booking-card';
import { PendingReviewsCard } from './_components/pending-reviews-card';
import { ActionResult } from '@/utils/action-result';

export default async function CustomerDashboardPage() {
  const result = await getCustomerDashboardData();

  if (result.type === ActionResult.UNAUTHORIZED) {
    throw new Error(result.message);
  }

  // FORBIDDEN is unreachable here: the protected layout's `requirePageAccess`
  // already redirected unauthenticated/unauthorized users. The service returns
  // only SUCCESS, UNAUTHORIZED, or UNEXPECTED. Defensive throw matches the
  // admin dashboard pattern (`app/(protected)/admin/page.tsx:36-43`) so the
  // page fails safely if the service contract ever changes to return FORBIDDEN.
  if (result.type === ActionResult.FORBIDDEN) {
    throw Object.assign(new Error(result.message), {
      name: 'ForbiddenPageError',
    });
  }

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }

  // ─── Simulate errors — uncomment one at a time to preview error.tsx ───
  // throw Object.assign(new Error('Session expired.'), { name: 'SessionExpiredError' });
  // throw Object.assign(new Error("You don't have access."), { name: 'ForbiddenPageError' });
  // throw new Error('An unexpected error occurred. Please try again.');
  // ──────────────────────────────────────────────────────────────────────

  const {
    nextBooking,
    pendingReviewCount,
    firstCourt,
    firstName,
    userFullName,
  } = result.data;

  return (
    <div className="container space-y-8 py-8">
      {/* ── Welcome ── */}
      <div>
        <h1 className="font-heading text-2xl font-bold">
          Welcome back, {firstName}
        </h1>
        <p className="text-muted-foreground">
          Here&apos;s a quick look at your bookings.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* ── Next booking ── */}
        <NextBookingCard booking={nextBooking} />

        {/* ── Pending reviews ── */}
        <PendingReviewsCard
          count={pendingReviewCount}
          firstCourt={firstCourt}
        />

        {/* ── Account snapshot (welcome continuation) ── */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Account
            </CardTitle>
            <UserIcon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-xs text-muted-foreground">Name</p>
              <p className="text-sm font-medium">
                {userFullName ?? 'Unknown user'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              nativeButton={false}
              render={<Link href="/customer/profile">Edit profile</Link>}
            />
          </CardContent>
        </Card>
      </div>

      {/* ── Quick book ── */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Quick Book
          </CardTitle>
          <SearchIcon className="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div>
            <p className="font-heading text-base font-semibold">
              Ready for your next game?
            </p>
            <p className="text-xs text-muted-foreground">
              Browse available courts and book a slot.
            </p>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/">Browse courts</Link>}
          />
        </CardContent>
      </Card>
    </div>
  );
}
