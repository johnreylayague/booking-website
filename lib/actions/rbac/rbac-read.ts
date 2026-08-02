'use server';

import { requireActionPermission } from '@/lib/actions/auth-actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { getRoleById, getGroupById, getUserDirectAccess } from '@/lib/queries/rbac';

/**
 * Thin server-action wrappers around read queries so client components
 * can fetch on-demand without importing server-only files.
 */

export async function fetchRoleDetailAction(
  roleId: number
): Promise<{ permissionIds: number[] } | null> {
  await requireActionPermission(PERMISSIONS.RBAC_VIEW);
  const detail = await getRoleById(roleId);
  if (!detail) return null;
  return { permissionIds: detail.permissionIds };
}

export async function fetchGroupDetailAction(
  groupId: number
): Promise<{ roleIds: number[]; userIds: string[] } | null> {
  await requireActionPermission(PERMISSIONS.RBAC_VIEW);
  const detail = await getGroupById(groupId);
  if (!detail) return null;
  return { roleIds: detail.roleIds, userIds: detail.userIds };
}

export async function fetchUserDirectAccessAction(
  userId: string
): Promise<{ groupIds: number[]; roleIds: number[] } | null> {
  await requireActionPermission(PERMISSIONS.RBAC_VIEW);
  return await getUserDirectAccess(userId);
}