import { type SessionUserDTO } from '@/data/auth';
import { requirePageAccess } from '@/services/page-service';
import { ActionResult } from '@/utils/action-result';
import { PROTECTED_PREFIXES } from '@/constants/routes';
import { GuestNavbar } from './guest-navbar';
import { AuthedNavbar } from './authed-navbar';

export async function Navbar() {
  let user: SessionUserDTO | null = null;
  let isGuest = false;

  // Same gate the protected layout runs, so the navbar can never advertise
  // a link that the gate would then refuse. Returns the session it already
  // resolved — no separate getSessionUserDTO call on this path.
  // PROTECTED_PREFIXES.CUSTOMER is the same constant proxy.ts uses.
  const access = await requirePageAccess(PROTECTED_PREFIXES.CUSTOMER);

  if (access.type === ActionResult.SUCCESS) {
    // data is PageAccessData on SUCCESS — safe to assert.
    user = access.data.user;
  } else if (
    access.type === ActionResult.UNAUTHORIZED ||
    access.type === ActionResult.FORBIDDEN ||
    access.type === ActionResult.NO_MATCHING_PAGE
  ) {
    // No session, signed in without customers.access, or the /customer Page
    // row missing/deactivated — all three render the guest navbar. Non-
    // customers (admin, staff) are treated as visitors on customer chrome.
    // The protected layout already handles NO_MATCHING_PAGE by rendering
    // NotFoundOrDashboard, so the navbar just needs to not crash here.
    isGuest = true;
  } else {
    // UNEXPECTED — propagate real runtime errors loudly.
    throw new Error(access.message);
  }

  if (isGuest || !user) return <GuestNavbar />;

  return <AuthedNavbar user={user} />;
}
