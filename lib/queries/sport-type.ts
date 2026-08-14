import { prisma } from '@/lib/prisma';
import { PaginatedResult, PaginationParams } from '@/lib/types';

export interface SportTypeOption {
  uuid: string;
  name: string;
}

export interface SportType {
  id: string;
  uuid: string;
  name: string;
  description?: string;
  courtCount: number;
}

export async function getSportTypes(): Promise<SportTypeOption[]> {
  const sportTypes = await prisma.sportType.findMany({
    orderBy: { name: 'asc' },
  });

  return sportTypes.map(({ uuid, name }) => ({
    uuid,
    name,
  }));
}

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
