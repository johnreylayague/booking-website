/**
 * Synchronous permission-check primitives — pure string-array logic, no DB.
 *
 * Domain-agnostic. Imported by `services/*` (auth-service, page-service,
 * permission-service), `lib/auth/rbac-policy.ts`, and `app/(protected)/layout.tsx`
 * / `app/(public)/auth/layout.tsx` for routing-time gates.
 *
 * Enforces strict exact permission matching without wildcard expansion.
 */

/**
 * Synchronous permission check — exact key match against user's permission array.
 */
export function hasPermission(
  userPerms: string[],
  needed: string
): boolean {
  return userPerms.includes(needed);
}

/**
 * Exact permission check — alias for `hasPermission` maintained for backward compatibility.
 */
export function hasExactPermission(
  userPerms: string[],
  needed: string
): boolean {
  return userPerms.includes(needed);
}

/**
 * Check if a user has ANY of the given permissions.
 * Returns true if at least one permission is satisfied.
 *
 * @example
 * hasAnyPermission(perms, [PERMISSIONS.USERS_VIEW, PERMISSIONS.USERS_UPDATE])
 */
export function hasAnyPermission(
  userPerms: string[],
  needed: string[]
): boolean {
  return needed.some((perm) => hasPermission(userPerms, perm));
}

/**
 * Check if a user has ALL of the given permissions.
 * Returns true if every permission is satisfied.
 *
 * @example
 * hasAllPermissions(perms, [PERMISSIONS.BOOKINGS_VIEW, PERMISSIONS.BOOKINGS_UPDATE])
 */
export function hasAllPermissions(
  userPerms: string[],
  needed: string[]
): boolean {
  return needed.every((perm) => hasPermission(userPerms, perm));
}
