import { type SessionUserDTO } from '@/data/auth';
import { requirePageAccess } from '@/services/page-service';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { PROTECTED_PREFIXES } from '@/constants/routes';
import { GuestNavbar } from './guest-navbar';
import { AuthedNavbar } from './authed-navbar';

export async function Navbar() {
  let user: SessionUserDTO | null = null;
  let showCustomerLinks = false;
  let isGuest = false;

  try {
    // Same gate the protected layout runs, so the navbar can never advertise
    // a link that the gate would then refuse. Returns the session it already
    // resolved — no separate getSessionUserDTO call on this path.
    // PROTECTED_PREFIXES.CUSTOMER is the same constant proxy.ts uses.
    const access = await requirePageAccess(PROTECTED_PREFIXES.CUSTOMER);
    user = access.user;
    showCustomerLinks = true;
  } catch (e) {
    // No session, or signed in without customers.access — both render the
    // guest navbar. Non-customers (admin, staff) are treated as visitors on
    // the customer-facing chrome.
    if (e instanceof UnauthorizedError || e instanceof ForbiddenError) {
      isGuest = true;
    } else {
      // Anything else is a config error — NoMatchingPageError (page row
      // missing or deactivated) propagates so misconfiguration fails loudly
      // rather than silently hiding links.
      throw e;
    }
  }

  if (isGuest || !user) return <GuestNavbar />;

  return <AuthedNavbar user={user} showCustomerLinks={showCustomerLinks} />;
}
