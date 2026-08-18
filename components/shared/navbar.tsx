import { type SessionUserDTO } from '@/data/auth';
import { requirePageAccess } from '@/services/page-service';
import { ActionResult } from '@/lib/utils/action-result';
import { PROTECTED_PREFIXES } from '@/constants/routes';
import { GuestNavbar } from './guest-navbar';
import { AuthedNavbar } from './authed-navbar';

export async function Navbar() {
  let user: SessionUserDTO | null = null;

  // Same gate the protected layout runs, so the navbar can never advertise
  // a link that the gate would then refuse. PROTECTED_PREFIXES.CUSTOMER is
  // the same constant proxy.ts uses. Non-SUCCESS results (UNAUTHORIZED for
  // no session, missing page, or missing permission; UNEXPECTED for fatal
  // errors) all render the guest chrome.
  const result = await requirePageAccess(PROTECTED_PREFIXES.CUSTOMER);

  if (result.type === ActionResult.SUCCESS) {
    user = result.data.user;
  }

  if (!user) return <GuestNavbar />;

  return <AuthedNavbar user={user} />;
}
