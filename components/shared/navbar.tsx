import { type SessionUserDTO } from '@/data/auth';
import {
  requirePageAccess,
  getSidebarPagesForUser,
} from '@/services/page-service';
import { ActionResult } from '@/utils/action-result';
import { PROTECTED_PREFIXES } from '@/constants/routes';
import { GuestNavbar } from './guest-navbar';
import { AuthedNavbar } from './authed-navbar';
import type { PageNavDTO } from '@/types/page';

export async function Navbar() {
  let user: SessionUserDTO | null = null;
  let pages: PageNavDTO[] = [];
  let isGuest = false;

  // Same gate the protected layout runs, so the navbar can never advertise
  // a link that the gate would then refuse. Returns the session it already
  // resolved — no separate getSessionUserDTO call on this path.
  // PROTECTED_PREFIXES.CUSTOMER is the same constant proxy.ts uses.
  const access = await requirePageAccess(PROTECTED_PREFIXES.CUSTOMER);

  // TEMP (dev only): artificial 3s delay so the Suspense skeleton fallback in
  // `app-layout.tsx` is actually visible during local dev. Real auth is fast;
  // remove this line before shipping.
  // await new Promise((resolve) => setTimeout(resolve, 3000));

  if (access.type === ActionResult.SUCCESS) {
    // data is PageAccessData on SUCCESS — safe to assert.
    user = access.data.user;
  } else {
    // UNAUTHORIZED / FORBIDDEN / NO_MATCHING_PAGE / UNEXPECTED — all render
    // guest. The protected layout handles each denial type with its own
    // inline component (SessionExpired / AccessDenied / NotFoundOrDashboard /
    // UnexpectedError), so navbar just needs to not crash here.
    isGuest = true;
  }

  if (isGuest || !user) return <GuestNavbar />;

  // Sidebar pages filtered by the user's group membership via auth_group_page.
  pages = await getSidebarPagesForUser(user.id);

  return <AuthedNavbar user={user} pages={pages} />;
}
