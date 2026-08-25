import Link from 'next/link';
import { SearchIcon, UserIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LOGIN_ROUTES } from '@/constants/routes';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { getCustomerDashboardData } from '@/services/customer-dashboard-service';
import { NextBookingCard } from './_components/next-booking-card';
import { PendingReviewsCard } from './_components/pending-reviews-card';
import { ActionResult } from '@/utils/action-result';

// Login route for the customer prefix — typed lookup of the existing constant.
// Resolves to `/auth/customer` (constants/routes.ts:22). Kept inline to avoid
// importing PROTECTED_PREFIXES just for this one access.
const CUSTOMER_LOGIN_HREF = LOGIN_ROUTES['/customer'];

export default async function CustomerDashboardPage() {
  const result = await getCustomerDashboardData();

  // Per-case UI rendered inline (no throw, no error.tsx). See
  // docs/notes/error-ui-pattern.md for why we switch instead of throwing.
  //
  // ── SIMULATION MODE ──
  // Uncomment ONE block below to force a specific return and check the UI.
  // Leave all three commented to use the real `result.type` flow.

  // [1] UNAUTHORIZED — session expired
  // return <SessionExpired loginHref={CUSTOMER_LOGIN_HREF} />;

  // [2] FORBIDDEN — access denied
  // return <AccessDenied />;

  // [3] UNEXPECTED — generic error with a custom message
  // return <UnexpectedError message="Simulated unexpected error from page.tsx" />;

  if (result.type === ActionResult.UNAUTHORIZED) {
    // Reachable only if the session expires between the layout's
    // requirePageAccess and this call. Layout normally redirects first.
    return <SessionExpired loginHref={CUSTOMER_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    // Defensive — layout redirects on FORBIDDEN. Kept for contract drift.
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }

  const {
    nextBooking,
    pendingReviewCount,
    firstCourt,
    firstName,
    userFullName,
  } = result.data as NonNullable<typeof result.data>;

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
          >
            Browse courts
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
