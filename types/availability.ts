// availability — court + blocked-slot + operating-hours types.
// The operating-hours interfaces previously lived in data/availability-dto.ts
// under the name `OperatingHoursDTO`; renamed to `OperatingHoursByDayDTO`
// to avoid colliding with the slot-availability DTO in types/booking.ts.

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

/**
 * Operating hours window — exposed slot-by-slot. `availableHours` is
 * sorted ascending (0..23 PHT). `closed: true` forces an empty array
 * regardless of any stored slots.
 */
export type OperatingHoursWindow = {
  closed: boolean;
  availableHours: number[]; // sorted 0..23 PHT
};

export interface OperatingHoursByDayDTO {
  uuid: string;
  courtId: number;
  courtUuid: string;
  courtName: string;
  dayOfWeek: number;
  hours: number[]; // 0..23 PHT
  closed: boolean;
}

export interface OperatingHoursByCourtDTO {
  courtUuid: string;
  courtName: string;
  hours: OperatingHoursByDayDTO[];
}
