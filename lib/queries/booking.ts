// lib/queries/booking.ts
import { prisma } from '@/lib/prisma';
import { BookingDTO, DashboardDataDTO } from '@/lib/dto/booking';

function mapStatusToUI(status: string): BookingDTO['status'] {
  switch (status) {
    case 'CONFIRMED':
      return 'upcoming';
    case 'COMPLETED':
      return 'completed';
    case 'CANCELLED':
      return 'cancelled';
    case 'REFUNDED':
      return 'refunded';
    default:
      return 'upcoming';
  }
}

function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTime(time: Date): string {
  return time.toString().slice(0, 5); // e.g. "09:00"
}

export async function getDashboardData(): Promise<DashboardDataDTO> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    todaysBookingsCount,
    todaysRevenueSum,
    totalCourts,
    upcomingCount,
    recentBookingsRaw,
  ] = await Promise.all([
    prisma.booking.count({
      where: { date: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) } },
    }),
    prisma.booking.aggregate({
      where: { date: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) } },
      _sum: { total: true },
    }),
    prisma.court.count(),
    prisma.booking.count({
      where: {
        status: 'CONFIRMED',
        date: { gte: today },
      },
    }),
    prisma.booking.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { court: { select: { name: true } } },
    }),
  ]);

  const todaysRevenue = todaysRevenueSum._sum.total
    ? Number(todaysRevenueSum._sum.total)
    : 0;

  const recentBookings: BookingDTO[] = recentBookingsRaw.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtName: b.court.name,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    total: Number(b.total),
    status: mapStatusToUI(b.status),
  }));

  return {
    todaysBookings: todaysBookingsCount,
    todaysRevenue,
    totalCourts,
    upcomingBookings: upcomingCount,
    recentBookings,
  };
}
