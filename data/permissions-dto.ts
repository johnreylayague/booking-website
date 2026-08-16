import { prisma } from '@/lib/prisma';
import { cache } from 'react';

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