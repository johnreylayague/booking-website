import 'dotenv/config';
import { PrismaClient, Prisma } from '../prisma/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const host = process.env.DB_HOST;
const port = process.env.DB_PORT
  ? parseInt(process.env.DB_PORT, 10)
  : undefined;
const user = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME;

const missing: string[] = [];
if (!host) missing.push('DB_HOST');
if (!process.env.DB_PORT) missing.push('DB_PORT');
if (!user) missing.push('DB_USER');
if (!password) missing.push('DB_PASSWORD');
if (!database) missing.push('DB_NAME');

if (missing.length > 0)
  throw new Error(`Missing required env vars: ${missing.join(', ')}`);

const adapter = new PrismaMariaDb({
  host,
  port,
  user,
  password,
  database,
  connectionLimit: 5,
});
const prisma = new PrismaClient({ adapter });

/**
 * Operating hours are operator-owned after the first seed — admins edit them via
 * /admin/operating-hours. The seed therefore fills gaps only and never overwrites,
 * matching the create-only (`update: {}`) convention used throughout prisma/seed.ts.
 *
 * Set SEED_OPERATING_HOURS_FORCE=1 to deliberately reset every court back to the
 * definitions in this file. That path is destructive — it discards admin edits.
 */
const FORCE_OPERATING_HOURS = process.env.SEED_OPERATING_HOURS_FORCE === '1';

type SportTypeDef = { key: string; name: string; description: string };
type VenueDef = {
  key: string;
  name: string;
  address: string;
  location: string;
  coordinates: { lat: number; lng: number };
};
type CourtDef = {
  key: string;
  venueKey: string;
  sportTypeKey: string;
  name: string;
  description: string;
  pricePerHour: number;
  location: string;
  coordinates?: { lat: number; lng: number };
  images: string[];
  amenities: string[];
  rules: string[];
};
type OperatingHoursDef = {
  courtKey: string;
  dayOfWeek: number;
  hours: number[];
  closed: boolean;
};
type ReviewDef = { courtKey: string; rating: number; comment: string };

const SPORT_TYPES: SportTypeDef[] = [
  {
    key: 'basketball',
    name: 'Basketball',
    description: 'Indoor basketball court with hardwood flooring',
  },
  {
    key: 'tennis',
    name: 'Tennis',
    description: 'Professional tennis court with acrylic surface',
  },
  {
    key: 'volleyball',
    name: 'Volleyball',
    description: 'Indoor volleyball court with regulation net',
  },
  {
    key: 'badminton',
    name: 'Badminton',
    description: 'Badminton court with proper lighting',
  },
];

const VENUES: VenueDef[] = [
  {
    key: 'downtown',
    name: 'Downtown Sports Complex',
    address: '123 Main St, Quezon City',
    location: 'Metro Manila',
    coordinates: { lat: 14.5995, lng: 120.9842 },
  },
  {
    key: 'community',
    name: 'Community Sports Center',
    address: '456 Oak Ave, Makati',
    location: 'Metro Manila',
    coordinates: { lat: 14.5547, lng: 121.0244 },
  },
];

const COURTS: CourtDef[] = [
  {
    key: 'c1',
    venueKey: 'downtown',
    sportTypeKey: 'basketball',
    name: 'Court 1 - Main',
    description: 'Championship-size basketball court',
    pricePerHour: 500,
    location: 'Building A, Floor 1',
    images: ['https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800'],
    amenities: ['Locker', 'Shower', 'Water Station'],
    rules: ['No food on court', 'Clean footwear only'],
  },
  {
    key: 'c2',
    venueKey: 'downtown',
    sportTypeKey: 'basketball',
    name: 'Court 2 - Standard',
    description: 'Standard basketball court',
    pricePerHour: 400,
    location: 'Building A, Floor 2',
    images: ['https://images.unsplash.com/photo-1547347298-4074fc3086f0?w=800'],
    amenities: ['Water Station'],
    rules: ['No food on court'],
  },
  {
    key: 'c3',
    venueKey: 'downtown',
    sportTypeKey: 'tennis',
    name: 'Court 3 - Championship',
    description: 'ITF-standard tennis court',
    pricePerHour: 600,
    location: 'Building B, Floor 1',
    coordinates: { lat: 14.6, lng: 120.985 },
    images: ['https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800'],
    amenities: ['Ball machine', 'Viewer seating', 'Pro shop'],
    rules: ['Proper tennis attire required'],
  },
  {
    key: 'c4',
    venueKey: 'community',
    sportTypeKey: 'tennis',
    name: 'Court 4 - Practice',
    description: 'Practice tennis court',
    pricePerHour: 350,
    location: 'Main Hall',
    coordinates: { lat: 14.555, lng: 121.025 },
    images: ['https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800'],
    amenities: ['Ball machine'],
    rules: ['Booking required'],
  },
  {
    key: 'c5',
    venueKey: 'downtown',
    sportTypeKey: 'volleyball',
    name: 'Court 5 - Beach',
    description: 'Beach volleyball court',
    pricePerHour: 450,
    location: 'Outdoor Area',
    images: [
      'https://images.unsplash.com/photo-1612872087720-bb8766a5ecf9?w=800',
    ],
    amenities: ['Sand area', 'Seating'],
    rules: ['No outside food'],
  },
  {
    key: 'c6',
    venueKey: 'community',
    sportTypeKey: 'badminton',
    name: 'Court 6 - Indoor',
    description: 'Indoor badminton court',
    pricePerHour: 300,
    location: 'Sports Hall B',
    images: [
      'https://images.unsplash.com/photo-1536076496542-a9b89e8e8de2?w=800',
    ],
    amenities: ['AC', 'Proper lighting'],
    rules: ['Non-marking shoes only'],
  },
];

const OPERATING_HOURS: OperatingHoursDef[] = COURTS.flatMap((court) => [
  { courtKey: court.key, dayOfWeek: 0, hours: [], closed: true },
  {
    courtKey: court.key,
    dayOfWeek: 1,
    hours: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    closed: false,
  },
  {
    courtKey: court.key,
    dayOfWeek: 2,
    hours: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    closed: false,
  },
  {
    courtKey: court.key,
    dayOfWeek: 3,
    hours: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    closed: false,
  },
  {
    courtKey: court.key,
    dayOfWeek: 4,
    hours: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    closed: false,
  },
  {
    courtKey: court.key,
    dayOfWeek: 5,
    hours: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    closed: false,
  },
  {
    courtKey: court.key,
    dayOfWeek: 6,
    hours: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    closed: false,
  },
]);

const REVIEWS: ReviewDef[] = [
  {
    courtKey: 'c1',
    rating: 4.5,
    comment:
      'Championship-size court with great lighting and clean facilities.',
  },
  {
    courtKey: 'c1',
    rating: 5.0,
    comment: 'Amazing experience! The court was well-maintained.',
  },
  {
    courtKey: 'c2',
    rating: 4.0,
    comment: 'Good court for the price. A bit crowded on weekends.',
  },
  {
    courtKey: 'c3',
    rating: 4.8,
    comment: 'Professional-grade tennis court. Loved the acrylic surface!',
  },
  {
    courtKey: 'c4',
    rating: 4.2,
    comment: 'Great practice court. Ball machine is a nice touch.',
  },
];

async function upsertSportType(
  tx: Prisma.TransactionClient,
  def: SportTypeDef
) {
  return tx.sportType.upsert({
    where: { name: def.name },
    update: { description: def.description },
    create: { name: def.name, description: def.description },
  });
}

async function upsertVenue(tx: Prisma.TransactionClient, def: VenueDef) {
  const existing = await tx.venue.findFirst({
    where: { name: def.name, address: def.address },
  });
  // Prisma 7's `client` generator types Json columns as `string | null`
  // at runtime, so we JSON.stringify the object values before insert.
  const coordinatesJson = def.coordinates
    ? JSON.stringify(def.coordinates)
    : null;
  if (existing) {
    return tx.venue.update({
      where: { id: existing.id },
      data: { location: def.location, coordinates: coordinatesJson },
    });
  }
  return tx.venue.create({
    data: {
      name: def.name,
      address: def.address,
      location: def.location,
      coordinates: coordinatesJson,
    },
  });
}

async function upsertCourt(
  tx: Prisma.TransactionClient,
  def: CourtDef,
  venueId: number,
  sportTypeId: number,
  fallbackCoordinates?: { lat: number; lng: number }
) {
  const existing = await tx.court.findFirst({
    where: { name: def.name, venueId },
  });
  const coordinatesObj = def.coordinates ?? fallbackCoordinates;
  // Prisma 7's `client` generator types Json columns as `string | null`
  // at runtime, so we JSON.stringify all object-valued columns.
  const coordinatesJson = coordinatesObj
    ? JSON.stringify(coordinatesObj)
    : null;
  const base = {
    venueId,
    sportTypeId,
    name: def.name,
    description: def.description,
    pricePerHour: def.pricePerHour,
    location: def.location,
    images: JSON.stringify(def.images),
    amenities: JSON.stringify(def.amenities),
    rules: JSON.stringify(def.rules),
  };
  const data = coordinatesJson
    ? { ...base, coordinates: coordinatesJson }
    : base;
  if (existing) {
    return tx.court.update({ where: { id: existing.id }, data });
  }
  return tx.court.create({ data });
}

async function upsertOperatingHour(
  tx: Prisma.TransactionClient,
  courtId: number,
  def: OperatingHoursDef
) {
  return tx.operatingHours.upsert({
    where: { courtId_dayOfWeek: { courtId, dayOfWeek: def.dayOfWeek } },
    // Create-only by default: preserves admin edits across re-runs.
    update: FORCE_OPERATING_HOURS ? { closed: def.closed } : {},
    create: {
      courtId,
      dayOfWeek: def.dayOfWeek,
      closed: def.closed,
      slots: {
        create: def.hours.map((hour) => ({ hour })),
      },
    },
  });
}

async function ensureTestUser(tx: Prisma.TransactionClient) {
  const existingUser = await tx.user.findUnique({ where: { id: 'user-1' } });
  if (existingUser) {
    const existingProfile = await tx.profile.findUnique({
      where: { userId: 'user-1' },
    });
    if (existingProfile) return existingProfile;
    // User exists but no profile — create one
    return tx.profile.create({
      data: {
        userId: 'user-1',
        fullName: 'Test User',
        email: 'test@example.com',
      },
    });
  }
  const user = await tx.user.create({
    data: {
      id: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
    },
  });
  return tx.profile.create({
    data: { userId: user.id, fullName: 'Test User', email: 'test@example.com' },
  });
}

async function upsertReview(
  tx: Prisma.TransactionClient,
  def: ReviewDef,
  courtId: number,
  profileId: number
) {
  const existing = await tx.review.findFirst({
    where: { courtId, profileId, comment: def.comment },
  });
  if (existing) {
    return tx.review.update({
      where: { id: existing.id },
      data: { rating: def.rating },
    });
  }
  return tx.review.create({
    data: { courtId, profileId, rating: def.rating, comment: def.comment },
  });
}

async function main() {
  const result = await prisma.$transaction(
    async (tx) => {
      const sportTypeByKey = new Map<string, number>();
      for (const def of SPORT_TYPES) {
        const record = await upsertSportType(tx, def);
        sportTypeByKey.set(def.key, record.id);
      }

      const venueByKey = new Map<string, number>();
      for (const def of VENUES) {
        const record = await upsertVenue(tx, def);
        venueByKey.set(def.key, record.id);
      }

      const courtIdByKey = new Map<string, number>();
      for (const def of COURTS) {
        const venueId = venueByKey.get(def.venueKey);
        const sportTypeId = sportTypeByKey.get(def.sportTypeKey);
        if (!venueId) throw new Error(`Venue not found: ${def.venueKey}`);
        if (!sportTypeId)
          throw new Error(`Sport type not found: ${def.sportTypeKey}`);
        const venue = await tx.venue.findUnique({ where: { id: venueId } });
        // venue.coordinates is stored as a JSON string (Prisma 7 client
        // generator); parse it before using as a fallback.
        const fallback = venue?.coordinates
          ? (JSON.parse(venue.coordinates) as { lat: number; lng: number })
          : undefined;
        const record = await upsertCourt(
          tx,
          def,
          venueId,
          sportTypeId,
          fallback
        );
        courtIdByKey.set(def.key, record.id);
      }

      let operatingHoursCount = 0;
      for (const def of OPERATING_HOURS) {
        const courtId = courtIdByKey.get(def.courtKey);
        if (!courtId) throw new Error(`Court not found: ${def.courtKey}`);
        await upsertOperatingHour(tx, courtId, def);
        operatingHoursCount++;
      }

      const testUser = await ensureTestUser(tx);

      let reviewCount = 0;
      for (const def of REVIEWS) {
        const courtId = courtIdByKey.get(def.courtKey);
        if (!courtId) throw new Error(`Court not found: ${def.courtKey}`);
        await upsertReview(tx, def, courtId, testUser.id);
        reviewCount++;
      }

      return { operatingHoursCount, reviewCount };
    },
    { timeout: 30000 }
  );

  console.log(
    `Catalog seed completed: ${SPORT_TYPES.length} sport types, ${VENUES.length} venues, ${COURTS.length} courts, ${result.operatingHoursCount} operating hours, ${result.reviewCount} reviews, 1 test user.` +
      (FORCE_OPERATING_HOURS
        ? ' (operating hours FORCE-RESET to seed defaults)'
        : ' (operating hours preserved where already present)')
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
