import 'server-only';
import type { Prisma } from '@/prisma/generated/prisma/client';

/**
 * RBAC policy — data access primitives.
 *
 * Why this module exists:
 *   `lib/auth/rbac-policy.ts` owns the *rules* (reserved slugs, last-manager
 *   guard, self-lockout check). Those rules run inside Prisma transactions
 *   started by the calling server action, so they need read access to the
 *   same transaction client.
 *
 *   This file owns the *queries* the rules call against that transaction.
 *   Splitting them keeps `lib/` free of Prisma queries per project convention
 *   (`lib/` is utilities/types/schemas; `data/` is the data access layer).
 *
 *   All functions take a `Prisma.TransactionClient` so they participate in the
 *   caller's transaction — no separate connection, no TOCTOU window.
 */

export interface UserGroupAndRoleIds {
  groupIds: number[];
  roleIds: number[];
}

export interface ManagerCandidate {
  id: string;
  groupIds: number[];
  roleIds: number[];
}

/**
 * Load a user's direct group + role assignments.
 * Returns `null` if the user no longer exists (treat as empty access upstream).
 */
export async function fetchUserGroupAndRoleIds(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<UserGroupAndRoleIds | null> {
  const current = await tx.user.findUnique({
    where: { id: userId },
    select: {
      userGroups: { select: { groupId: true } },
      userRoles: { select: { roleId: true } },
    },
  });

  if (!current) return null;

  return {
    groupIds: current.userGroups.map((ug) => ug.groupId),
    roleIds: current.userRoles.map((ur) => ur.roleId),
  };
}

/**
 * Resolve role IDs reachable through the given groups.
 * Returns `[]` when `groupIds` is empty.
 */
export async function fetchGroupRoleIds(
  tx: Prisma.TransactionClient,
  groupIds: readonly number[]
): Promise<number[]> {
  if (groupIds.length === 0) return [];

  const groupRoles = await tx.groupRole.findMany({
    where: { groupId: { in: [...groupIds] } },
    select: { roleId: true },
  });

  return groupRoles.map((gr) => gr.roleId);
}

/**
 * Resolve permission keys granted by the given roles.
 * Returns `[]` when `roleIds` is empty.
 */
export async function fetchRolePermissionKeys(
  tx: Prisma.TransactionClient,
  roleIds: readonly number[]
): Promise<string[]> {
  if (roleIds.length === 0) return [];

  const rolePermissions = await tx.rolePermission.findMany({
    where: { roleId: { in: [...roleIds] } },
    select: { permission: { select: { key: true } } },
  });

  return rolePermissions.map((rp) => rp.permission.key as string);
}

/**
 * Load every user that could plausibly be an admin+rbac manager, along with
 * their direct group + role assignments. The caller will project each one
 * through the effective-access rules.
 *
 * @param tx transaction client
 * @param options.excludeUserId user being demoted (not counted toward survivors)
 */
export async function fetchManagerCandidates(
  tx: Prisma.TransactionClient,
  options: { excludeUserId?: string } = {}
): Promise<ManagerCandidate[]> {
  const managers = await tx.user.findMany({
    where: options.excludeUserId ? { id: { not: options.excludeUserId } } : {},
    select: {
      id: true,
      userGroups: { select: { groupId: true } },
      userRoles: { select: { roleId: true } },
    },
  });

  return managers.map((user) => ({
    id: user.id,
    groupIds: user.userGroups.map((ug) => ug.groupId),
    roleIds: user.userRoles.map((ur) => ur.roleId),
  }));
}