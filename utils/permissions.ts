/**
 * Synchronous permission-check primitives — pure string-array logic, no DB.
 *
 * Domain-agnostic. Imported by `services/*` (auth-service, page-service,
 * permission-service), `lib/auth/rbac-policy.ts`, and `app/(protected)/layout.tsx`
 * / `app/(public)/auth/layout.tsx` for routing-time gates.
 *
 * Supports hierarchical wildcards at any depth: a grant for `pages.*` covers
 * everything below it. `pages.customer.*` covers `pages.customer` itself
 * (without this, a user with `pages.customer.*` would NOT pass the
 * `/customer` Account page gate, which is `pages.customer`).
 */

/**
 * Synchronous permission check — use when you already have the permission list.
 * Supports wildcards at any depth: "users.*" covers "users.view", and
 * "pages.admin.*" covers "pages.admin.<x>". A grant for `pages.*`
 * (the top-level wildcard) covers everything below it.
 *
 * `prefix.*` covers `prefix` itself (e.g. `pages.customer.*` covers
 * `pages.customer`) — without this, a user with `pages.customer.*`
 * would NOT see the `/customer` Account page (whose gate is
 * `pages.customer`).
 */
export function hasPermission(
  userPerms: string[],
  needed: string
): boolean {
  if (userPerms.includes(needed)) return true;

  // Walk every possible prefix and check for a `prefix.*` wildcard.
  // Stops at length because checking `needed.*` would only match a
  // hypothetical `needed.*` grant — but that's harmless to check too.
  const parts = needed.split('.');
  for (let i = 1; i <= parts.length; i++) {
    const wildcard = `${parts.slice(0, i).join('.')}.*` as string;
    if (userPerms.includes(wildcard)) return true;
  }

  return false;
}

/**
 * Exact permission check — no wildcard expansion.
 *
 * Use when the needed key is a single concrete grant. The page gate is the
 * case this exists for: `page.requiredPermissionKey` is always one explicit
 * key from `auth_permission.key`, so prefix-walking is dead work there.
 *
 * For wildcard-aware checks — where a `users.*` grant must satisfy a
 * `users.view` requirement — use `hasPermission` instead.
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
