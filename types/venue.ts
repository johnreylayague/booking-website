// venue — venue DTOs (admin + dropdown consumers)

export interface VenueDTO {
  uuid: string;
  venueId: number;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  createdAt: string;
  updatedAt: string;
  courtCount: number;
}

export interface VenueOption {
  uuid: string;
  dbId: number;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
}

export interface Venue {
  uuid: string;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  createdAt: Date;
  updatedAt: Date;
  courtCount: number;
}
