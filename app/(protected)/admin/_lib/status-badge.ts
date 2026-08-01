import type { BookingStatusDTO } from '@/lib/dto/booking';

export function getStatusBadgeVariant(status: BookingStatusDTO) {
  switch (status) {
    case 'upcoming':
      return 'default';
    case 'pending':
      return 'secondary';
    case 'completed':
      return 'outline';
    case 'cancelled':
    case 'refunded':
      return 'destructive';
    default:
      return 'secondary';
  }
}
