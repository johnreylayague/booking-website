import 'server-only';
import { prisma } from '@/lib/prisma';
import type { PaginatedResult, PaginationParams } from '@/lib/types';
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
} from '@/lib/dto/rbac';

// ─────────────────────────────────────────────────────────────────────────────
// Permissions
// ─────────────────────────────────────────────────────────────────────────────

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

// ─────────────────────────────────────────────────────────────────────────────
// Roles
// ─────────────────────────────────────────────────────────────────────────────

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

// ─────────────────────────────────────────────────────────────────────────────
// Groups
// ─────────────────────────────────────────────────────────────────────────────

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

// ─────────────────────────────────────────────────────────────────────────────
// Users
// ─────────────────────────────────────────────────────────────────────────────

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
        OR: [
          { email: { contains: search } },
          { name: { contains: search } },
        ],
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

  // Compute inherited role IDs and effective permission counts.
  // For each user: gather (direct roles) ∪ (roles from each group they belong to).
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