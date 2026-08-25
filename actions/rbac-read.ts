'use server';

import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  getRoleByIdForRbacRead as getRoleById,
  getGroupByIdForRbacRead as getGroupById,
  getUserDirectAccessForRbacRead as getUserDirectAccess,
} from '@/services/admin-rbac-service';
import { ActionResult } from '@/utils/action-result';

/**
 * Thin server-action wrappers around read queries so client components
 * can fetch on-demand without importing server-only files.
 */

export async function fetchRoleDetailAction(
  roleId: number
): Promise<{ permissionIds: number[] } | null> {
  const perm = await requirePermission(PERMISSIONS.RBAC_VIEW);
  if (perm.type !== ActionResult.SUCCESS) return null;
  const detail = await getRoleById(roleId);
  if (!detail) return null;
  return { permissionIds: detail.permissionIds };
}

export async function fetchGroupDetailAction(
  groupId: number
): Promise<{ roleIds: number[]; userIds: string[] } | null> {
  const perm = await requirePermission(PERMISSIONS.RBAC_VIEW);
  if (perm.type !== ActionResult.SUCCESS) return null;
  const detail = await getGroupById(groupId);
  if (!detail) return null;
  return { roleIds: detail.roleIds, userIds: detail.userIds };
}

export async function fetchUserDirectAccessAction(
  userId: string
): Promise<{ groupIds: number[]; roleIds: number[] } | null> {
  const perm = await requirePermission(PERMISSIONS.RBAC_VIEW);
  if (perm.type !== ActionResult.SUCCESS) return null;
  return await getUserDirectAccess(userId);
}
