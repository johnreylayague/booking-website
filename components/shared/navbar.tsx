import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { requirePageAccess } from '@/services/page-service';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { PROTECTED_PREFIXES } from '@/constants/routes';
import { GuestNavbar } from './guest-navbar';
import { AuthedNavbar } from './authed-navbar';

export async function Navbar() {
  let user: SessionUserDTO | null = null;
  let showCustomerLinks = false;

  try {
    // Same gate the protected layout runs, so the navbar can never advertise
    // a link that the gate would then refuse. Returns the session it already
    // resolved — no separate getSessionUserDTO call on this path.
    // PROTECTED_PREFIXES.CUSTOMER is the same constant proxy.ts uses.
    const access = await requirePageAccess(PROTECTED_PREFIXES.CUSTOMER);
    user = access.user;
    showCustomerLinks = true;
  } catch (e) {
    // No session: public visitor.
    if (e instanceof UnauthorizedError) return <GuestNavbar />;

    // Anything that is not a permission failure is a config error —
    // NoMatchingPageError (page row missing or deactivated) propagates so
    // misconfiguration fails loudly rather than silently hiding links.
    if (!(e instanceof ForbiddenError)) throw e;

    // Signed in, but lacks customers.access. Still renders an authed navbar,
    // minus the customer links — so the session is needed here. The gate
    // threw before returning it, and getCurrentSession is cache()-wrapped
    // (data/auth.ts:10), so this is a cache hit, not a second query.
    user = await getSessionUserDTO();
  }

  if (!user) return <GuestNavbar />;

  return <AuthedNavbar user={user} showCustomerLinks={showCustomerLinks} />;
}
