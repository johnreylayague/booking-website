// court — full court shape used by booking panel + public court page.
// SportKind was renamed from the old `SportType` string union to avoid
// collision with the `SportType` interface in types/sport-type.ts.

export type SportKind = 'tennis' | 'basketball' | 'badminton' | 'pickleball';

export interface CourtDTO {
  uuid: string;
  courtId: number;
  name: string;
  sport: SportKind;
  venue: string;
  venueUuid: string;
  venueId: number;
  sportTypeId: number;
  sportTypeUuid: string;
  sportTypeName: string;
  description: string;
  images: string[];
  pricePerHour: number;
  amenities: string[];
  rules: string[];
  rating: number;
  reviewCount: number;
  location: string;
  operatingHours: {
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    closed: boolean;
  }[];
  coordinates?: { lat: number; lng: number };
}
