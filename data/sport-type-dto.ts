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
