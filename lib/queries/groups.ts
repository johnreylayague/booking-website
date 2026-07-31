import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/prisma';

// ─────────────────────────────────────────────────────────────────────────────
// Group membership queries — read path for the page gate and sidebar filter.
//
// Single source of truth for "is this user in this group?" semantics.
// The page gate (`requirePageAccess`) and the sidebar filter
// (`getVisiblePagesForUser`) both call into this module so they cannot drift.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Exact-membership check. Returns true if the user is in the group.
 * Single findUnique on the composite (userId, groupId) key.
 */
export async function userInGroup(
  userId: string,
  groupId: string
): Promise<boolean> {
  const row = await prisma.userGroup.findUnique({
    where: { userId_groupId: { userId, groupId } },
    select: { id: true },
  });
  return row !== null;
}

/**
 * All group IDs a user belongs to, as a Set for O(1) membership lookups.
 * Used by `getVisiblePagesForUser` to filter the sidebar in a single pass.
 */
export const getUserGroupIds = cache(
  async (userId: string): Promise<Set<string>> => {
    const rows = await prisma.userGroup.findMany({
      where: { userId },
      select: { groupId: true },
    });
    return new Set(rows.map((r) => r.groupId));
  }
);

/**
 * All groups, ordered for the admin Pages-tab group dropdown.
 * Returns a small lookup DTO with id, slug, and name.
 */
export interface GroupLookupDTO {
  id: string;
  slug: string;
  name: string;
}

export const getGroupsLookup = cache(async (): Promise<GroupLookupDTO[]> => {
  const rows = await prisma.group.findMany({
    select: { id: true, slug: true, name: true },
    orderBy: { name: 'asc' },
  });
  return rows;
});
