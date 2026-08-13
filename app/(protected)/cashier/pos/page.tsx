import { withErrorHandling } from '@/lib/queries/errors';
import { getCashierTodaySnapshot } from '@/data/cashier-booking-dto';
import { CashierDashboardClient } from './_components/cashier-dashboard-client';

export default async function CashierBookingPage() {
  const snapshot = await withErrorHandling(
    getCashierTodaySnapshot,
    'getCashierTodaySnapshot'
  );
  return <CashierDashboardClient snapshot={snapshot} />;
}
