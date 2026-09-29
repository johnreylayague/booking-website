/**
 * Route constants for the booking-website app.
 *
 * Single source of truth for protected path prefixes, per-user-type login
 * routes, the forbidden page, and the per-prefix login route lookup.
 *
 * Convention: future constant files live as siblings in `constants/<topic>.ts`
 * — no subfolders.
 */

export const PROTECTED_PREFIXES = {
  ADMIN: '/admin',
  STAFF: '/staff',
  CASHIER: '/cashier',
  CUSTOMER: '/customer',
} as const;

export const LOGIN_ROUTES = {
  [PROTECTED_PREFIXES.ADMIN]: '/auth/admin/login',
  [PROTECTED_PREFIXES.STAFF]: '/auth/staff/login',
  [PROTECTED_PREFIXES.CASHIER]: '/auth/cashier/login',
  [PROTECTED_PREFIXES.CUSTOMER]: '/auth/customer',
} as const;

export const FORBIDDEN_PATH = '/forbidden';

/**
 * Login route each role's pages send an expired session to. Pre-resolved from
 * `LOGIN_ROUTES` so pages import the href instead of re-deriving it.
 */
export const ADMIN_LOGIN_HREF = LOGIN_ROUTES[PROTECTED_PREFIXES.ADMIN];
export const STAFF_LOGIN_HREF = LOGIN_ROUTES[PROTECTED_PREFIXES.STAFF];
export const CASHIER_LOGIN_HREF = LOGIN_ROUTES[PROTECTED_PREFIXES.CASHIER];
export const CUSTOMER_LOGIN_HREF = LOGIN_ROUTES[PROTECTED_PREFIXES.CUSTOMER];

/**
 * Pick the login route for the protected prefix a path falls under.
 * Returns null when the path is not under any protected prefix.
 */
export function loginRouteFor(pathname: string): string | null {
  for (const prefix of Object.keys(LOGIN_ROUTES) as Array<
    keyof typeof LOGIN_ROUTES
  >) {
    if (pathname.startsWith(prefix)) return LOGIN_ROUTES[prefix];
  }
  return null;
}
