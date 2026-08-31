import 'server-only';
import { prisma } from '@/lib/prisma';
import type { PaginatedResult, PaginationParams } from '@/types/pagination';

/**
 * SportType DTO — pure data access.
 *
 * The `SportTypeDTO` interface is declared locally above `getSportTypeDTO`,
 * the function that primarily produces it. Components import it from this
 * file's regular exports.
 */

/**
 * Result of `data/sport-type-dto.ts:getSportTypeDTO` — the sport-type shape
 * used by admin management pages and the sport-type-detail consumer.
 */
export interface SportTypeDTO {
  uuid: string;
  sportTypeId: number;
  name: string;
  description?: string;
  courtCount: number;
}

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
    uuid: sportType.uuid,
    sportTypeId: sportType.id,
    name: sportType.name,
    description: sportType.description ?? undefined,
    courtCount: sportType._count.courts,
  };
}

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

// ─────────────────────────────────────────────────────────────────────────────
// Write helpers — used by services so server actions don't reach into prisma.
// ─────────────────────────────────────────────────────────────────────────────

export async function findSportTypeIdByUuid(uuid: string) {
  return prisma.sportType.findUnique({
    where: { uuid },
    select: { id: true },
  });
}

export async function createSportTypeRecord(input: {
  name: string;
  description: string | null;
}) {
  return prisma.sportType.create({
    data: {
      name: input.name,
      description: input.description,
    },
  });
}

export async function updateSportTypeRecord(
  uuid: string,
  input: { name: string; description: string | null }
) {
  return prisma.sportType.update({
    where: { uuid },
    data: {
      name: input.name,
      description: input.description,
    },
  });
}

export async function courtExistsForSportType(sportTypeId: number) {
  return prisma.court.findFirst({ where: { sportTypeId } });
}

export async function deleteSportTypeRecord(uuid: string) {
  return prisma.sportType.delete({ where: { uuid } });
}
