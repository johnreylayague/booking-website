import { type SessionUserDTO } from '@/data/auth';
import {
  requirePageAccess,
  getSidebarPagesForUserByPermission,
} from '@/services/page-service';
import { ActionResult } from '@/utils/action-result';
import { PROTECTED_PREFIXES } from '@/constants/routes';
import { PERMISSIONS } from '@/constants/permissions';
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

  // Sidebar scope is keyed off the `pages.customer.*` permission namespace
  // (see `getSidebarPagesForUserByPermission`), so renaming/moving a customer
  // route does not silently drop its navbar entry.
  const sidebar = await getSidebarPagesForUserByPermission(
    PERMISSIONS.PAGES_CUSTOMER_NAMESPACE
  );
  if (sidebar.type === ActionResult.SUCCESS) {
    pages = sidebar.data.pages;
  }

  return <AuthedNavbar user={user} pages={pages} />;
}
