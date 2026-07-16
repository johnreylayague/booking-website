import { prisma } from '@/lib/prisma';

export interface SportTypeOption {
  uuid: string;
  name: string;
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
