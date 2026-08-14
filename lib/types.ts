export type SportType = 'tennis' | 'basketball' | 'badminton' | 'pickleball';

export interface Court {
  id: string;
  uuid: string;
  courtDbId?: number;
  name: string;
  sport: SportType;
  venue: string;
  venueUuid: string;
  venueDbId: number;
  sportTypeDbId: number;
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
    dayOfWeek: number; // 0-6, 0 = Sunday
    openTime: string; // "06:00"
    closeTime: string; // "22:00"
    closed: boolean;
  }[];
  coordinates?: { lat: number; lng: number };
}

export interface Venue {
  id: string;
  name: string;
  address: string;
  courts: string[];
}

export interface TimeSlot {
  time: string;
  available: boolean;
}

export interface Booking {
  id: string;
  referenceNumber: string;
  userId: string;
  userName: string;
  userPhone: string;
  courtId: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: 'upcoming' | 'completed' | 'cancelled' | 'refunded';
  paymentMethod: 'gcash' | 'maya' | 'card';
  createdAt: string;
  cancelledAt?: string;
  refundAmount?: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  paymentMethods?: PaymentMethod[];
}

export interface PaymentMethod {
  id: string;
  type: 'gcash' | 'maya' | 'card';
  last4?: string;
  brand?: string;
  isDefault: boolean;
}

export interface Review {
  id: string;
  courtId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CourtFilters {
  sport?: SportType;
  priceRange?: [number, number];
  venueUuid?: string;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
  search?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PendingBooking {
  courtId: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  subtotal: number;
  convenienceFee: number;
  total: number;
}

export interface PendingBookingDTO {
  courtDbId: number;
  courtUuid: string;
  courtName: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  subtotal: number;
  convenienceFee: number;
  total: number;
}

export interface OperatingHoursDTO {
  uuid: string;
  courtId: number;
  courtUuid: string;
  courtName: string;
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  closed: boolean;
}
