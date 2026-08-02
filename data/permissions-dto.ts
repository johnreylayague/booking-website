import { prisma } from '@/lib/prisma';
import { cache } from 'react';
import { getSessionUserDTO } from '@/data/auth';
import type { PermissionString } from '@/lib/auth/permissions-seed';

/**
 * Get all permissions for a user (cached per request).
 * Uses React cache() so multiple calls within the same request = 1 DB query.
 * Deduplicates via Set() in case user has multiple groups/roles with overlapping perms.
 * Queries from User downward (user → groups → roles → permissions) for cleaner Prisma navigation.
 */
export const getUserPermissions = cache(async (userId: string): Promise<PermissionString[]> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userGroups: {
        include: {
          group: {
            include: {
              groupRoles: {
                include: {
                  role: {
                    include: {
                      permissions: {
                        include: {
                          permission: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      userRoles: {
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user) return [];

  const permSet = new Set<PermissionString>();

  // Collect from group-based roles
  for (const ug of user.userGroups) {
    for (const gr of ug.group.groupRoles) {
      for (const rp of gr.role.permissions) {
        permSet.add(rp.permission.key as PermissionString);
      }
    }
  }

  // Collect from direct role assignments
  for (const ur of user.userRoles) {
    for (const rp of ur.role.permissions) {
      permSet.add(rp.permission.key as PermissionString);
    }
  }

  return [...permSet];
});

/**
 * Check if a user has a specific permission.
 * Use this in server actions and page components.
 * Supports wildcard: "users.*" covers "users.view", "users.delete", etc.
 */
export async function can(userId: string, perm: PermissionString): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, perm);
}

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
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  if (userPerms.includes(needed)) return true;

  // Walk every possible prefix and check for a `prefix.*` wildcard.
  // Stops at length because checking `needed.*` would only match a
  // hypothetical `needed.*` grant — but that's harmless to check too.
  const parts = needed.split('.');
  for (let i = 1; i <= parts.length; i++) {
    const wildcard = `${parts.slice(0, i).join('.')}.*` as PermissionString;
    if (userPerms.includes(wildcard)) return true;
  }

  return false;
}

/**
 * Check if a user has ANY of the given permissions.
 * Returns true if at least one permission is satisfied.
 *
 * @example
 * hasAnyPermission(perms, [PERMISSIONS.USERS_VIEW, PERMISSIONS.USERS_UPDATE])
 */
export function hasAnyPermission(
  userPerms: PermissionString[],
  needed: PermissionString[]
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
  userPerms: PermissionString[],
  needed: PermissionString[]
): boolean {
  return needed.every((perm) => hasPermission(userPerms, perm));
}

/**
 * Throw if the current session user lacks the given permission key.
 * Reuses `getUserPermissions` + `hasPermission` (wildcards are auto-resolved:
 * `bookings.*` covers `bookings.view`, `bookings.create`, etc.).
 *
 * Call this as the first line of any DTO that should be gated.
 * Throws `Error('Unauthorized')` if no session; `Error('Forbidden: missing
 * permission "..."')` if the user lacks the key.
 */
export async function requirePermission(key: PermissionString): Promise<void> {
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }
  const perms = await getUserPermissions(user.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}
