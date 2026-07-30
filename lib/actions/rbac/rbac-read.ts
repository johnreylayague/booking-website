'use server';

import { requirePermission } from '@/lib/auth/actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { getRoleById, getGroupById, getUserDirectAccess } from '@/lib/queries/rbac';

/**
 * Thin server-action wrappers around read queries so client components
 * can fetch on-demand without importing server-only files.
 */

export async function fetchRoleDetailAction(
  roleId: string
): Promise<{ permissionIds: string[] } | null> {
  await requirePermission(PERMISSIONS.RBAC_VIEW);
  const detail = await getRoleById(roleId);
  if (!detail) return null;
  return { permissionIds: detail.permissionIds };
}

export async function fetchGroupDetailAction(
  groupId: string
): Promise<{ roleIds: string[]; userIds: string[] } | null> {
  await requirePermission(PERMISSIONS.RBAC_VIEW);
  const detail = await getGroupById(groupId);
  if (!detail) return null;
  return { roleIds: detail.roleIds, userIds: detail.userIds };
}

export async function fetchUserDirectAccessAction(
  userId: string
): Promise<{ groupIds: string[]; roleIds: string[] } | null> {
  await requirePermission(PERMISSIONS.RBAC_VIEW);
  return await getUserDirectAccess(userId);
}