import 'server-only';

import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';

/**
 * Resolves the signed-in user's state, including which role-specific
 * dashboard they should land on.
 *
 * Dashboard priority (first match wins):
 *   admin.access       → /admin
 *   staff.access       → /staff
 *   customers.access   → /
 *
 * If the user has none of these (e.g. a permissions-only user with no
 * dashboard access), `dashboard` falls back to `/`.
 *
 * Used by `app/(public)/auth/layout.tsx` to route signed-in users away
 * from login forms to their own dashboard.
 */
export type AuthState =
  { signedIn: false } | { signedIn: true; dashboard: string };

/**
 * Get the current session user for layout-level guards.
 *
 * Wraps `data/auth.getSessionUserDTO` so layout/page server components do
 * not have to reach into `data/` directly.
 */
export const getSessionUserForLayout = getSessionUserDTO;

/**
 * Get the current user's permissions for layout-level guards.
 *
 * Wraps `data/permissions-dto.getUserPermissions` so layout/page server
 * components do not have to reach into `data/` directly.
 */
export const getUserPermissionsForLayout = getUserPermissions;
