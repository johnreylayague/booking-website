import type { Prisma } from '@/prisma/generated/prisma/client';
import { hasPermission } from '@/data/permissions-dto';
import { PERMISSIONS, type PermissionString } from './permissions-seed';

/**
 * RBAC policy — single source of truth for safety rules governing
 * role, permission, group, and user-assignment mutations.
 *
 * Why this module exists:
 *  - Reserved record protection (don't allow deleting `admin` role or `rbac.*` permission)
 *  - Last-manager guard (don't allow removing the last admin+rbac user)
 *  - Self-edit safety (don't allow an admin to lock themselves out via UI)
 *  - Effective-access evaluation (access comes from groups + direct roles)
 *
 * All server actions that mutate RBAC tables must call the relevant
 * assert/check functions BEFORE writing, inside the same Prisma transaction
 * to avoid TOCTOU races.
 */

export class RbacPolicyError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'RbacPolicyError';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Reserved identifiers — system records that cannot be deleted or (in many
// cases) edited. Slugs and keys here are matched exactly; the `rbac.*` and
// `users.*` wildcards use startsWith checks.
// ─────────────────────────────────────────────────────────────────────────────

export const SYSTEM_ROLE_SLUGS = ['admin', 'super-admin', 'staff', 'customer'] as const;
export const SYSTEM_GROUP_SLUGS = ['administrators', 'super-admins', 'staff-team', 'customers'] as const;

/**
 * Reserved permission keys — these are referenced by application code
 * constants and cannot be deleted or renamed without breaking auth.
 * Use prefix checks for wildcards (`rbac.*`, `users.*`).
 */
const RESERVED_PERMISSION_KEY_PREFIXES = ['rbac.', 'admin.', 'staff.'] as const;
const RESERVED_PERMISSION_KEY_EXACT = ['users.*', 'bookings.*', 'settings.*', 'profile.*'] as const;

export function isSystemRoleSlug(slug: string): boolean {
  return SYSTEM_ROLE_SLUGS.includes(slug as (typeof SYSTEM_ROLE_SLUGS)[number]);
}

export function isSystemGroupSlug(slug: string): boolean {
  return SYSTEM_GROUP_SLUGS.includes(slug as (typeof SYSTEM_GROUP_SLUGS)[number]);
}

export function isSystemPermissionKey(key: string): boolean {
  if (RESERVED_PERMISSION_KEY_EXACT.includes(key as (typeof RESERVED_PERMISSION_KEY_EXACT)[number])) {
    return true;
  }
  return RESERVED_PERMISSION_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * Assert a slug/key is NOT a system record.
 * Throws RbacPolicyError with a stable code so server actions can map to a
 * user-facing form error.
 */
export function assertNotSystemRole(slug: string): void {
  if (isSystemRoleSlug(slug)) {
    throw new RbacPolicyError(
      `Cannot modify reserved system role "${slug}".`,
      'RBAC_SYSTEM_ROLE'
    );
  }
}

export function assertNotSystemGroup(slug: string): void {
  if (isSystemGroupSlug(slug)) {
    throw new RbacPolicyError(
      `Cannot modify reserved system group "${slug}".`,
      'RBAC_SYSTEM_GROUP'
    );
  }
}

export function assertNotSystemPermission(key: string): void {
  if (isSystemPermissionKey(key)) {
    throw new RbacPolicyError(
      `Cannot modify reserved system permission "${key}".`,
      'RBAC_SYSTEM_PERMISSION'
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Effective-access evaluation
//
// A user's effective permissions = union of:
//   - direct user-role assignments
//   - group-role assignments (through groups they belong to)
//
// Used by lockout checks: after a proposed change, would the user still
// have admin+rbac management rights?
// ─────────────────────────────────────────────────────────────────────────────

interface EffectiveAccess {
  permissions: Set<PermissionString>;
  hasRbacManagement: boolean;
  hasAdminAccess: boolean;
}

/**
 * Resolve a user's effective permission set from groups + direct roles.
 * Accepts either an empty (proposed) override or the user's current state.
 *
 * @param tx Prisma transaction client (must be passed so the read is consistent
 *           with the write that follows in the same transaction).
 * @param userId user whose access we're evaluating
 * @param options when provided, replaces userGroups/userRoles in the projection
 *                — used to test a "what-if" before committing.
 */
export async function computeEffectiveAccess(
  tx: Prisma.TransactionClient,
  userId: string,
  options?: {
    proposedGroupIds?: readonly number[];
    proposedRoleIds?: readonly number[];
  }
): Promise<EffectiveAccess> {
  const current = await tx.user.findUnique({
    where: { id: userId },
    select: {
      userGroups: { select: { groupId: true } },
      userRoles: { select: { roleId: true } },
    },
  });

  if (!current) {
    return {
      permissions: new Set<PermissionString>(),
      hasRbacManagement: false,
      hasAdminAccess: false,
    };
  }

  const groupIds = options?.proposedGroupIds ?? current.userGroups.map((ug) => ug.groupId);
  const roleIds = options?.proposedRoleIds ?? current.userRoles.map((ur) => ur.roleId);

  // Roles reachable via groups
  const groupRoles = groupIds.length
    ? await tx.groupRole.findMany({
        where: { groupId: { in: [...groupIds] } },
        select: { roleId: true },
      })
    : [];

  const allRoleIds = [...new Set([...roleIds, ...groupRoles.map((gr) => gr.roleId)])];

  const rolePermissions = allRoleIds.length
    ? await tx.rolePermission.findMany({
        where: { roleId: { in: allRoleIds } },
        select: { permission: { select: { key: true } } },
      })
    : [];

  const permissions = new Set<PermissionString>(
    rolePermissions.map((rp) => rp.permission.key as PermissionString)
  );

  return {
    permissions,
    hasAdminAccess: hasPermission([...permissions], PERMISSIONS.ADMIN_ACCESS),
    hasRbacManagement: hasPermission([...permissions], PERMISSIONS.RBAC_ALL),
  };
}

/**
 * Ensure at least one user remains with effective admin+rbac management
 * access. Counts the set of users whose effective access includes both
 * `admin.access` AND `rbac.*`. If zero, the proposed change would lock
 * the system out.
 *
 * @param tx transaction client
 * @param options.excludeUserId user whose access we're about to revoke —
 *                              they're not counted toward the survivors
 * @returns true if ≥1 manager remains, false if the change would orphan
 */
export async function hasAtLeastOneRbacManager(
  tx: Prisma.TransactionClient,
  options: { excludeUserId?: string } = {}
): Promise<boolean> {
  // All users who currently have rbac.* in their effective permissions
  // (direct or via groups). We check post-state rather than pre-state to
  // detect a demotion.
  const managers = await tx.user.findMany({
    where: options.excludeUserId ? { id: { not: options.excludeUserId } } : {},
    select: {
      id: true,
      userGroups: {
        select: { groupId: true },
      },
      userRoles: {
        select: { roleId: true },
      },
    },
  });

  for (const user of managers) {
    const access = await computeEffectiveAccess(tx, user.id);
    if (access.hasAdminAccess && access.hasRbacManagement) {
      return true;
    }
  }

  return false;
}

/**
 * Self-edit guard for `setUserGroups` / `setUserRoles`:
 * if the target user IS the current user, ensure the proposed change
 * preserves admin+rbac management.
 *
 * Returns void on success; throws RbacPolicyError if the edit would
 * demote the current user.
 */
export async function assertCurrentUserRetainsManagement(
  tx: Prisma.TransactionClient,
  currentUserId: string,
  targetUserId: string,
  options: {
    proposedGroupIds?: readonly number[];
    proposedRoleIds?: readonly number[];
  }
): Promise<void> {
  if (currentUserId !== targetUserId) return;

  const projected = await computeEffectiveAccess(tx, targetUserId, options);
  if (!(projected.hasAdminAccess && projected.hasRbacManagement)) {
    throw new RbacPolicyError(
      'This change would remove your own admin and RBAC management access. Ask another administrator to make this change.',
      'RBAC_SELF_LOCKOUT'
    );
  }
}