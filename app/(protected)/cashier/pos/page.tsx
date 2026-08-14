import { fetchPosTodaySnapshot } from '@/actions/pos-actions';
import { CashierDashboardClient } from './_components/cashier-dashboard-client';

export default async function CashierBookingPage() {
  const snapshot = await fetchPosTodaySnapshot();
  return <CashierDashboardClient snapshot={snapshot} />;
}
