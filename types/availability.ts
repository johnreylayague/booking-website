// availability — court + blocked-slot DTOs

export interface CourtDTO {
  id: number;
  uuid: string;
  name: string;
  venueName: string;
}

export interface BlockedSlotDTO {
  id: number;
  courtId: number;
  date: string; // yyyy-MM-dd
  time: string; // HH:mm
  reason: string | null;
}
