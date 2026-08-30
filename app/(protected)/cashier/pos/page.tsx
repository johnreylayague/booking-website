import { getPosTodaySnapshot } from '@/services/cashier-pos-service';
import { CashierDashboardClient } from './_components/cashier-dashboard-client';
import { ActionResult } from '@/utils/action-result';
import { CASHIER_LOGIN_HREF } from '@/constants/routes';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';

export default async function CashierBookingPage() {
  const result = await getPosTodaySnapshot();

  // Per-case UI rendered inline (no throw, no error.tsx). See
  // docs/notes/error-ui-pattern.md for why we switch instead of throwing.
  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={CASHIER_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }

  return <CashierDashboardClient snapshot={result.data} />;
}
