import Link from 'next/link';
import { SearchIcon, UserIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getSessionUserDTO } from '@/data/auth';
import { getCustomerBookings } from '@/services/booking-service';
import { findUserReviewedCourtIds } from '@/data/review-dto';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { NextBookingCard } from './_components/next-booking-card';
import { PendingReviewsCard } from './_components/pending-reviews-card';

export default async function CustomerDashboardPage() {
  const user = await getSessionUserDTO();
  const allBookings = await getCustomerBookings();

  // Next booking — soonest CONFIRMED booking (date ASC, startTime ASC tiebreak).
  const nextBooking = allBookings
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .sort((a, b) => {
      if (a.date === b.date) {
        return a.startTime.localeCompare(b.startTime);
      }
      return a.date.localeCompare(b.date);
    })[0] ?? null;

  // Pending review count — distinct courts with a past-completed booking
  // (endTime < now) and no review yet. Mirrors bookings-client.tsx logic.
  const now = new Date();
  const reviewedSet = await findUserReviewedCourtIds(
    user?.id ?? '',
    [...new Set(allBookings.map((b) => b.courtDbId))]
  );
  const pendingReviewCourts = new Map<number, { courtDbId: number; courtName: string }>();
  for (const b of allBookings) {
    if (b.status !== BookingStatus.COMPLETED) continue;
    const endAt = new Date(`${b.date}T${b.endTime}`);
    if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
    if (reviewedSet.has(b.courtDbId)) continue;
    if (!pendingReviewCourts.has(b.courtDbId)) {
      pendingReviewCourts.set(b.courtDbId, {
        courtDbId: b.courtDbId,
        courtName: b.courtName,
      });
    }
  }
  const pendingReviewCount = pendingReviewCourts.size;
  // Pick the soonest pending review (by booking date) so the "Review now"
  // CTA opens the most stale one first.
  const pendingReviewsList = allBookings.filter(
    (b) =>
      b.status === BookingStatus.COMPLETED &&
      pendingReviewCourts.has(b.courtDbId)
  );
  const firstPendingReview = pendingReviewsList
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const firstCourt = firstPendingReview
    ? {
        courtDbId: firstPendingReview.courtDbId,
        courtName: firstPendingReview.courtName,
      }
    : null;

  const firstName = user?.name?.split(' ')[0] ?? 'there';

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
              <p className="text-sm font-medium">{user?.name ?? 'Unknown user'}</p>
            </div>
            <Button variant="outline" size="sm" className="w-full" nativeButton={false} render={<Link href="/customer/profile">Edit profile</Link>} />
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
          <Button nativeButton={false} render={<Link href="/">Browse courts</Link>} />
        </CardContent>
      </Card>
    </div>
  );
}
