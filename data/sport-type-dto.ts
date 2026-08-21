import 'server-only';
import { prisma } from '@/lib/prisma';
import type { SportTypeDTO } from './dto-types';

/**
 * SportType DTO — pure data access.
 *
 * Single function `getSportTypeDTO`. The `SportTypeDTO` interface lives in
 * `data/dto-types.ts` so components can import it without pulling in this
 * file's `server-only` / Prisma surface.
 */

export async function getSportTypeDTO(
  uuid: string
): Promise<SportTypeDTO | null> {
  const sportType = await prisma.sportType.findUnique({
    where: { uuid },
    select: {
      uuid: true,
      id: true,
      name: true,
      description: true,
      _count: { select: { courts: true } },
    },
  });

  if (!sportType) return null;

  return {
    id: sportType.uuid,
    uuid: sportType.uuid,
    sportTypeDbId: sportType.id,
    name: sportType.name,
    description: sportType.description ?? undefined,
    courtCount: sportType._count.courts,
  };
}

import type { PaginatedResult, PaginationParams } from '@/data/dto-types';

/**
 * Slim sport-type DTO for select / dropdown consumers. Just uuid + name.
 */
export interface SportTypeOption {
  uuid: string;
  name: string;
}

/**
 * Full sport-type list (no pagination) — for select / dropdown consumers.
 * Ordered by name asc.
 */
export async function getSportTypes(): Promise<SportTypeOption[]> {
  const sportTypes = await prisma.sportType.findMany({
    orderBy: { name: 'asc' },
  });

  return sportTypes.map(({ uuid, name }) => ({
    uuid,
    name,
  }));
}

/**
 * Full sport-type row DTO for the admin sport-types table.
 * `courtCount` is denormalized via `_count`.
 */
export interface SportType {
  id: string;
  uuid: string;
  name: string;
  description?: string;
  courtCount: number;
}

/**
 * Paginated sport-type list for the admin sport-types table. Search
 * matches name / description.
 */
export async function getSportTypesPaginated(
  params: PaginationParams
): Promise<PaginatedResult<SportType>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [
          { name: { contains: search } },
          { description: { contains: search } },
        ],
      }
    : {};

  const [sportTypes, total] = await Promise.all([
    prisma.sportType.findMany({
      where,
      include: {
        _count: { select: { courts: true } },
      },
      orderBy: { name: 'asc' },
      skip,
      take: pageSize,
    }),
    prisma.sportType.count({ where }),
  ]);

  const items: SportType[] = sportTypes.map((sportType) => ({
    id: sportType.uuid,
    uuid: sportType.uuid,
    name: sportType.name,
    description: sportType.description ?? undefined,
    courtCount: sportType._count.courts,
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
