import { getPosTodaySnapshot } from '@/services/cashier-pos-service';
import { CashierDashboardClient } from './_components/cashier-dashboard-client';

export default async function CashierBookingPage() {
  const result = await getPosTodaySnapshot();
  if (result.type !== 'success') {
    throw new Error(result.message);
  }
  return <CashierDashboardClient snapshot={result.data} />;
}
