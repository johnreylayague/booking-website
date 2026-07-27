import {
  Court,
  Venue,
  Review,
  TimeSlot,
  CourtFilters,
  SportType,
  Booking,
} from './types';

export const venues: Venue[] = [
  {
    id: 'v1',
    name: 'Rizal Memorial Sports Center',
    address: 'Manila, Metro Manila',
    courts: ['c1', 'c5'],
  },
  {
    id: 'v2',
    name: 'BGC Sports Hub',
    address: 'Taguig, Metro Manila',
    courts: ['c2', 'c6'],
  },
  {
    id: 'v3',
    name: 'ASEANA Sports Arena',
    address: 'Parañaque, Metro Manila',
    courts: ['c3', 'c7'],
  },
  {
    id: 'v4',
    name: 'Alabang Country Club',
    address: 'Muntinlupa, Metro Manila',
    courts: ['c4', 'c8'],
  },
];

export const courts: Court[] = [
  {
    id: "c1",
    name: "Center Court 1",
    sport: "tennis",
    sportTypeUuid: "s1",
    venue: "Rizal Memorial Sports Center",
    venueUuid: "v1",
    description: "Professional-grade hard court with excellent lighting",
    images: ["https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800"],
    pricePerHour: 1500,
    amenities: ["floodlights", "changing rooms", "parking"],
    rules: ["No smoking", "No food on court", "Wear proper shoes"],
    rating: 4.8,
    reviewCount: 124,
    location: "Manila, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: false },
      { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
    ],
  },
  {
    id: "c2",
    name: "Championship Court",
    sport: "tennis",
    sportTypeUuid: "s1",
    venue: "BGC Sports Hub",
    venueUuid: "v2",
    description: "Premium clay court with stadium seating",
    images: ["https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800"],
    pricePerHour: 2000,
    amenities: ["floodlights", "pro shop", "cafeteria"],
    rules: ["No smoking", "Proper tennis attire required"],
    rating: 4.9,
    reviewCount: 89,
    location: "Taguig, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "07:00", closeTime: "21:00", closed: false },
      { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
    ],
  },
  {
    id: "c3",
    name: "Grand Slam Arena",
    sport: "basketball",
    sportTypeUuid: "s2",
    venue: "ASEANA Sports Arena",
    venueUuid: "v3",
    description: "NBA-sized indoor court with air conditioning",
    images: ["https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800"],
    pricePerHour: 2500,
    amenities: ["air conditioning", "bleachers", "sound system"],
    rules: ["No smoking", "No outside food"],
    rating: 4.7,
    reviewCount: 203,
    location: "Parañaque, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "09:00", closeTime: "18:00", closed: false },
      { dayOfWeek: 1, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 2, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 3, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 4, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 5, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 6, openTime: "07:00", closeTime: "23:00", closed: false },
    ],
  },
  {
    id: "c4",
    name: "Street Ball Court",
    sport: "basketball",
    sportTypeUuid: "s2",
    venue: "Alabang Country Club",
    venueUuid: "v4",
    description: "Outdoor court with modern flooring",
    images: ["https://images.unsplash.com/photo-1547347298-4074fc3086f0?w=800"],
    pricePerHour: 1200,
    amenities: ["floodlights", "parking"],
    rules: ["No smoking"],
    rating: 4.5,
    reviewCount: 67,
    location: "Muntinlupa, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: false },
      { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
    ],
  },
  {
    id: "c5",
    name: "Smash Court",
    sport: "badminton",
    sportTypeUuid: "s3",
    venue: "Rizal Memorial Sports Center",
    venueUuid: "v1",
    description: "Indoor badminton court with professional nets",
    images: ["https://images.unsplash.com/photo-1536076496542-a9b89e8e8de2?w=800"],
    pricePerHour: 500,
    amenities: ["air conditioning", "changing rooms"],
    rules: ["No smoking", "Indoor shoes only"],
    rating: 4.6,
    reviewCount: 156,
    location: "Manila, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: false },
      { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
    ],
  },
  {
    id: "c6",
    name: "Net Masters",
    sport: "badminton",
    sportTypeUuid: "s3",
    venue: "BGC Sports Hub",
    venueUuid: "v2",
    description: "Synthetic court with excellent ventilation",
    images: ["https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?w=800"],
    pricePerHour: 600,
    amenities: ["floodlights", "parking"],
    rules: ["No smoking", "Indoor shoes only"],
    rating: 4.4,
    reviewCount: 98,
    location: "Taguig, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: false },
      { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
    ],
  },
  {
    id: "c7",
    name: "Paddle Paradise",
    sport: "pickleball",
    sportTypeUuid: "s4",
    venue: "ASEANA Sports Arena",
    venueUuid: "v3",
    description: "Brand new pickleball court with all amenities",
    images: ["https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800"],
    pricePerHour: 800,
    amenities: ["floodlights", "paddles rental", "refreshments"],
    rules: ["No smoking"],
    rating: 4.8,
    reviewCount: 45,
    location: "Parañaque, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "09:00", closeTime: "18:00", closed: false },
      { dayOfWeek: 1, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 2, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 3, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 4, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 5, openTime: "07:00", closeTime: "23:00", closed: false },
      { dayOfWeek: 6, openTime: "07:00", closeTime: "23:00", closed: false },
    ],
  },
  {
    id: "c8",
    name: "Dink Zone",
    sport: "pickleball",
    sportTypeUuid: "s4",
    venue: "Alabang Country Club",
    venueUuid: "v4",
    description: "Outdoor pickleball court",
    images: ["https://images.unsplash.com/photo-1612872087720-bb8766a5ecf9?w=800"],
    pricePerHour: 700,
    amenities: ["floodlights", "parking"],
    rules: ["No smoking"],
    rating: 4.3,
    reviewCount: 32,
    location: "Muntinlupa, Metro Manila",
    operatingHours: [
      { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: false },
      { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
      { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
    ],
  },
];

export const bookings: Booking[] = [
  {
    id: 'b1',
    referenceNumber: 'BK-2024-001',
    userId: 'u1',
    userName: 'Maria Santos',
    userPhone: '+639123456789',
    courtId: '55afb054-c68b-436f-abae-b26c3936021f',
    date: '2024-01-15',
    startTime: '09:00',
    endTime: '10:00',
    duration: 1,
    subtotal: 1500,
    convenienceFee: 150,
    total: 1650,
    status: 'upcoming',
    paymentMethod: 'gcash',
    createdAt: '2024-01-10T08:00:00Z',
  },
  {
    id: 'b2',
    referenceNumber: 'BK-2024-002',
    userId: 'u2',
    userName: 'John Doe',
    userPhone: '+639234567890',
    courtId: '55afb054-c68b-436f-abae-b26c3936021f',
    date: '2024-01-15',
    startTime: '14:00',
    endTime: '16:00',
    duration: 2,
    subtotal: 4000,
    convenienceFee: 400,
    total: 4400,
    status: 'upcoming',
    paymentMethod: 'maya',
    createdAt: '2024-01-12T10:00:00Z',
  },
  {
    id: 'b3',
    referenceNumber: 'BK-2024-003',
    userId: 'u3',
    userName: 'Ana Reyes',
    userPhone: '+639345678901',
    courtId: '006ff241-88c8-4260-86fb-8466970d7c08',
    date: '2024-01-16',
    startTime: '11:00',
    endTime: '13:00',
    duration: 2,
    subtotal: 5000,
    convenienceFee: 500,
    total: 5500,
    status: 'upcoming',
    paymentMethod: 'card',
    createdAt: '2024-01-13T09:00:00Z',
  },
  {
    id: 'b4',
    referenceNumber: 'BK-2024-004',
    userId: 'u4',
    userName: 'Carlos Lim',
    userPhone: '+639456789012',
    courtId: '55afb054-c68b-436f-abae-b26c3936021f',
    date: '2024-01-17',
    startTime: '16:00',
    endTime: '18:00',
    duration: 2,
    subtotal: 3000,
    convenienceFee: 300,
    total: 3300,
    status: 'upcoming',
    paymentMethod: 'gcash',
    createdAt: '2024-01-14T14:00:00Z',
  },
  {
    id: 'b5',
    referenceNumber: 'BK-2024-005',
    userId: 'u5',
    userName: 'Bethany Tan',
    userPhone: '+639567890123',
    courtId: '9db92a31-1695-4242-b932-cbf34752d7b2',
    date: '2024-01-10',
    startTime: '08:00',
    endTime: '10:00',
    duration: 2,
    subtotal: 1000,
    convenienceFee: 100,
    total: 1100,
    status: 'completed',
    paymentMethod: 'gcash',
    createdAt: '2024-01-05T08:00:00Z',
  },
];

export const reviews: Review[] = [
  {
    id: 'r1',
    courtId: 'c1',
    userId: 'u1',
    userName: 'Maria Santos',
    rating: 5,
    comment: 'Excellent court conditions and very professional staff!',
    createdAt: '2024-01-15T10:30:00Z',
  },
  {
    id: 'r2',
    courtId: 'c1',
    userId: 'u2',
    userName: 'John Doe',
    rating: 4,
    comment: 'Great experience overall. The court was well-maintained.',
    createdAt: '2024-01-10T14:20:00Z',
  },
  {
    id: 'r3',
    courtId: 'c3',
    userId: 'u3',
    userName: 'Ana Reyes',
    rating: 5,
    comment: 'Best basketball court in the area. Will definitely come back!',
    createdAt: '2024-01-08T16:45:00Z',
  },
  {
    id: 'r4',
    courtId: 'c5',
    userId: 'u4',
    userName: 'Carlos Lim',
    rating: 5,
    comment: 'Perfect badminton setup. The nets are tournament-grade.',
    createdAt: '2024-01-05T09:15:00Z',
  },
  {
    id: 'r5',
    courtId: 'c7',
    userId: 'u5',
    userName: 'Bethany Tan',
    rating: 4,
    comment: 'Love the new pickleball courts! Staff was very helpful.',
    createdAt: '2024-01-02T11:00:00Z',
  },
];

export function generateTimeSlots(courtId: string, date: Date): TimeSlot[] {
  const court = courts.find((c) => c.id === courtId);
  if (!court) return [];

  const dayOfWeek = date.getDay();
  const hours = court.operatingHours.find((h) => h.dayOfWeek === dayOfWeek);
  if (!hours || hours.closed) return [];

  const slots: TimeSlot[] = [];
  const [openHour] = hours.openTime.split(':').map(Number);
  const [closeHour] = hours.closeTime.split(':').map(Number);

  for (let h = openHour; h < closeHour; h++) {
    const time = `${h.toString().padStart(2, '0')}:00`;
    const available = Math.random() > 0.3;
    slots.push({ time, available });
  }

  return slots;
}

export function getCourtById(id: string): Court | undefined {
  return courts.find((court) => court.id === id);
}

export function getReviewsByCourtId(courtId: string): Review[] {
  return reviews.filter((review) => review.courtId === courtId);
}

export function filterCourts(filters: CourtFilters): Court[] {
  return courts.filter((court) => {
    if (filters.sport && court.sport !== filters.sport) return false;
    if (filters.venueUuid && court.venueUuid !== filters.venueUuid)
      return false;
    if (filters.priceRange) {
      const [min, max] = filters.priceRange;
      if (court.pricePerHour < min || court.pricePerHour > max) return false;
    }
    return true;
  });
}

export const sportLabels: Record<SportType, string> = {
  tennis: 'Tennis',
  basketball: 'Basketball',
  badminton: 'Badminton',
  pickleball: 'Pickleball',
};
