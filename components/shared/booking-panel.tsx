import { CourtDTO } from '@/data/court-dto';
import { BookingPanelClient } from './booking-panel-client';

export async function BookingPanel({ court }: { court: CourtDTO }) {
  return <BookingPanelClient court={court} />;
}
