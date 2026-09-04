import 'server-only';
import { prisma } from '@/lib/prisma';
import { cache } from 'react';
import type { PaginatedResult, PaginationParams } from '@/types/pagination';
import type {
  GroupDetailDTO,
  GroupListDTO,
  GroupOption,
  PermissionDTO,
  PermissionOption,
  RoleDetailDTO,
  RoleListDTO,
  RoleOption,
  UserAssignmentsDTO,
  UserLookupDTO,
} from '@/types/rbac';

/**
 * Get all permissions for a user (cached per request).
 * Uses React cache() so multiple calls within the same request = 1 DB query.
 * Deduplicates via Set() in case user has multiple groups/roles with overlapping perms.
 * Queries from User downward (user → groups → roles → permissions) for cleaner Prisma navigation.
 *
 * This file stays focused on the query. The sync primitive `hasPermission`
 * lives in `data/dto-helpers.ts`; the async `requirePermission` and `can`
 * live in `lib/services/permission-service.ts` (they're service-layer
 * auth logic that uses `getSessionUserDTO`).
 */
export const getUserPermissions = cache(
  async (userId: string): Promise<string[]> => {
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

    const permSet = new Set<string>();

    // Collect from group-based roles
    for (const ug of user.userGroups) {
      for (const gr of ug.group.groupRoles) {
        for (const rp of gr.role.permissions) {
          permSet.add(rp.permission.key as string);
        }
      }
    }

    // Collect from direct role assignments
    for (const ur of user.userRoles) {
      for (const rp of ur.role.permissions) {
        permSet.add(rp.permission.key as string);
      }
    }

    return [...permSet];
  }
);

/**
 * Get all group IDs for a user (cached per request).
 * Used for group-page access checks.
 */
export const getUserGroupIds = cache(
  async (userId: string): Promise<number[]> => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userGroups: {
          select: { groupId: true },
        },
      },
    });
    if (!user) return [];
    return user.userGroups.map((ug) => ug.groupId);
  }
);

export async function getPermissions(
  params: PaginationParams
): Promise<PaginatedResult<PermissionDTO>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [
          { resource: { contains: search } },
          { action: { contains: search } },
          { key: { contains: search } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.permission.findMany({
      where,
      include: {
        _count: {
          select: { rolePermissions: true },
        },
      },
      orderBy: [{ resource: 'asc' }, { action: 'asc' }],
      skip,
      take: pageSize,
    }),
    prisma.permission.count({ where }),
  ]);

  const items: PermissionDTO[] = rows.map((p) => ({
    id: p.id,
    resource: p.resource,
    action: p.action,
    key: p.key,
    createdAt: p.createdAt.toISOString(),
    roleCount: p._count.rolePermissions,
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getPermissionsLookup(): Promise<PermissionOption[]> {
  const rows = await prisma.permission.findMany({
    select: { id: true, resource: true, action: true, key: true },
    orderBy: [{ resource: 'asc' }, { action: 'asc' }],
  });
  return rows.map((p) => ({
    id: p.id,
    resource: p.resource,
    action: p.action,
    key: p.key,
  }));
}

export async function getRoles(
  params: PaginationParams
): Promise<PaginatedResult<RoleListDTO>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [
          { name: { contains: search } },
          { slug: { contains: search } },
          { description: { contains: search } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.role.findMany({
      where,
      include: {
        _count: {
          select: {
            permissions: true,
            userRoles: true,
            groupRoles: true,
          },
        },
      },
      orderBy: [{ name: 'asc' }],
      skip,
      take: pageSize,
    }),
    prisma.role.count({ where }),
  ]);

  const items: RoleListDTO[] = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    createdAt: r.createdAt.toISOString(),
    permissionCount: r._count.permissions,
    userCount: r._count.userRoles,
    groupCount: r._count.groupRoles,
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getRoleById(id: number): Promise<RoleDetailDTO | null> {
  const row = await prisma.role.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          permissions: true,
          userRoles: true,
          groupRoles: true,
        },
      },
      permissions: {
        select: { permissionId: true },
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    permissionCount: row._count.permissions,
    userCount: row._count.userRoles,
    groupCount: row._count.groupRoles,
    permissionIds: row.permissions.map((rp) => rp.permissionId),
  };
}

export async function getRolesLookup(): Promise<RoleOption[]> {
  const rows = await prisma.role.findMany({
    select: { id: true, slug: true, name: true },
    orderBy: [{ name: 'asc' }],
  });
  return rows;
}

export async function getGroups(
  params: PaginationParams
): Promise<PaginatedResult<GroupListDTO>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [
          { name: { contains: search } },
          { slug: { contains: search } },
          { description: { contains: search } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.group.findMany({
      where,
      include: {
        _count: {
          select: {
            userGroups: true,
            groupRoles: true,
          },
        },
      },
      orderBy: [{ name: 'asc' }],
      skip,
      take: pageSize,
    }),
    prisma.group.count({ where }),
  ]);

  const items: GroupListDTO[] = rows.map((g) => ({
    id: g.id,
    slug: g.slug,
    name: g.name,
    description: g.description,
    createdAt: g.createdAt.toISOString(),
    userCount: g._count.userGroups,
    roleCount: g._count.groupRoles,
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getGroupById(id: number): Promise<GroupDetailDTO | null> {
  const row = await prisma.group.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          userGroups: true,
          groupRoles: true,
        },
      },
      groupRoles: { select: { roleId: true } },
      userGroups: { select: { userId: true } },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    userCount: row._count.userGroups,
    roleCount: row._count.groupRoles,
    roleIds: row.groupRoles.map((gr) => gr.roleId),
    userIds: row.userGroups.map((ug) => ug.userId),
  };
}

export async function getGroupsLookup(): Promise<GroupOption[]> {
  const rows = await prisma.group.findMany({
    select: { id: true, slug: true, name: true },
    orderBy: [{ name: 'asc' }],
  });
  return rows;
}

export async function getUsersLookup(): Promise<UserLookupDTO[]> {
  const rows = await prisma.user.findMany({
    select: { id: true, email: true, name: true },
    orderBy: [{ email: 'asc' }],
  });
  return rows.map((u) => ({ id: u.id, email: u.email, name: u.name }));
}

export interface UserPageParams {
  page: number;
  pageSize: number;
  search?: string;
}

export async function getUsersWithAssignments(
  params: UserPageParams
): Promise<PaginatedResult<UserAssignmentsDTO>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [{ email: { contains: search } }, { name: { contains: search } }],
      }
    : {};

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        userGroups: { select: { groupId: true } },
        userRoles: { select: { roleId: true } },
      },
      orderBy: [{ email: 'asc' }],
      skip,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  const items: UserAssignmentsDTO[] = [];

  for (const u of users) {
    const directGroupIds = u.userGroups.map((ug) => ug.groupId);
    const directRoleIds = u.userRoles.map((ur) => ur.roleId);

    const groupRoles = directGroupIds.length
      ? await prisma.groupRole.findMany({
          where: { groupId: { in: directGroupIds } },
          select: { roleId: true },
        })
      : [];

    const inheritedRoleIds = [...new Set(groupRoles.map((gr) => gr.roleId))];
    const allRoleIds = [...new Set([...directRoleIds, ...inheritedRoleIds])];

    const effectivePermissionCount = allRoleIds.length
      ? await prisma.rolePermission.count({
          where: { roleId: { in: allRoleIds } },
        })
      : 0;

    items.push({
      id: u.id,
      email: u.email,
      name: u.name,
      directRoleIds,
      directGroupIds,
      inheritedRoleIds,
      effectivePermissionCount,
    });
  }

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getUserDirectAccess(userId: string): Promise<{
  groupIds: number[];
  roleIds: number[];
} | null> {
  const row = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userGroups: { select: { groupId: true } },
      userRoles: { select: { roleId: true } },
    },
  });
  if (!row) return null;
  return {
    groupIds: row.userGroups.map((ug) => ug.groupId),
    roleIds: row.userRoles.map((ur) => ur.roleId),
  };
}
