import { prisma } from '../lib/prisma';

async function main() {
  // Clean existing data
  await prisma.blockedSlot.deleteMany();
  await prisma.operatingHours.deleteMany();
  await prisma.court.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.sportType.deleteMany();

  // 1. Create SportTypes
  const basketball = await prisma.sportType.create({
    data: {
      name: "Basketball",
      description: "Indoor basketball court with hardwood flooring",
    },
  });

  const tennis = await prisma.sportType.create({
    data: {
      name: "Tennis",
      description: "Professional tennis court with acrylic surface",
    },
  });

  const volleyball = await prisma.sportType.create({
    data: {
      name: "Volleyball",
      description: "Indoor volleyball court with regulation net",
    },
  });

  const badminton = await prisma.sportType.create({
    data: {
      name: "Badminton",
      description: "Badminton court with proper lighting",
    },
  });

  // 2. Create Venues
  const downtown = await prisma.venue.create({
    data: {
      name: "Downtown Sports Complex",
      address: "123 Main St, Quezon City",
      location: "Metro Manila",
      coordinates: { lat: 14.5995, lng: 120.9842 },
    },
  });

  const community = await prisma.venue.create({
    data: {
      name: "Community Sports Center",
      address: "456 Oak Ave, Makati",
      location: "Metro Manila",
      coordinates: { lat: 14.5547, lng: 121.0244 },
    },
  });

  // 3. Create Courts
  const court1 = await prisma.court.create({
    data: {
      venueId: downtown.id,
      sportTypeId: basketball.id,
      name: "Court 1 - Main",
      description: "Championship-size basketball court",
      pricePerHour: 500,
      location: "Building A, Floor 1",
      images: ["https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800"],
      amenities: ["Locker", "Shower", "Water Station"],
      rules: ["No food on court", "Clean footwear only"],
    },
  });

  const court2 = await prisma.court.create({
    data: {
      venueId: downtown.id,
      sportTypeId: basketball.id,
      name: "Court 2 - Standard",
      description: "Standard basketball court",
      pricePerHour: 400,
      location: "Building A, Floor 2",
      images: ["https://images.unsplash.com/photo-1547347298-4074fc3086f0?w=800"],
      amenities: ["Water Station"],
      rules: ["No food on court"],
    },
  });

  const court3 = await prisma.court.create({
    data: {
      venueId: downtown.id,
      sportTypeId: tennis.id,
      name: "Court 3 - Championship",
      description: "ITF-standard tennis court",
      pricePerHour: 600,
      location: "Building B, Floor 1",
      images: ["https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800"],
      amenities: ["Ball machine", "Viewer seating", "Pro shop"],
      rules: ["Proper tennis attire required"],
    },
  });

  const court4 = await prisma.court.create({
    data: {
      venueId: community.id,
      sportTypeId: tennis.id,
      name: "Court 4 - Practice",
      description: "Practice tennis court",
      pricePerHour: 350,
      location: "Main Hall",
      images: ["https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800"],
      amenities: ["Ball machine"],
      rules: ["Booking required"],
    },
  });

  const court5 = await prisma.court.create({
    data: {
      venueId: downtown.id,
      sportTypeId: volleyball.id,
      name: "Court 5 - Beach",
      description: "Beach volleyball court",
      pricePerHour: 450,
      location: "Outdoor Area",
      images: ["https://images.unsplash.com/photo-1612872087720-bb8766a5ecf9?w=800"],
      amenities: ["Sand area", "Seating"],
      rules: ["No outside food"],
    },
  });

  const court6 = await prisma.court.create({
    data: {
      venueId: community.id,
      sportTypeId: badminton.id,
      name: "Court 6 - Indoor",
      description: "Indoor badminton court",
      pricePerHour: 300,
      location: "Sports Hall B",
      images: ["https://images.unsplash.com/photo-1536076496542-a9b89e8e8de2?w=800"],
      amenities: ["AC", "Proper lighting"],
      rules: ["Non-marking shoes only"],
    },
  });

  // 4. Create OperatingHours for each court (8 AM - 10 PM, 7 days)
  const courts = [court1, court2, court3, court4, court5, court6];
  const openTime = new Date("2026-07-12 08:00:00");
  const closeTime = new Date("2026-07-12 22:00:00");

  for (const court of courts) {
    for (let day = 0; day <= 6; day++) {
      await prisma.operatingHours.create({
        data: {
          courtId: court.id,
          dayOfWeek: day,
          openTime,
          closeTime,
          closed: false,
        },
      });
    }
  }

  // 4a. Create a test user for reviews
  const testUser = await prisma.user.create({
    data: {
      id: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
      role: 'customer',
    },
  });

  // 4b. Create admin user
  // Requires ADMIN_EMAIL and ADMIN_PASSWORD env vars — no fallback values
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD env vars are required');
  }

  if (!(await prisma.user.findUnique({ where: { email: adminEmail } }))) {
    const { hashPassword } = await import('better-auth/crypto');
    const { generateId } = await import('@better-auth/core/utils/id');

    const admin = await prisma.user.create({
      data: {
        id: generateId(),
        email: adminEmail,
        name: 'Admin',
        role: 'admin',
      },
    });

    await prisma.account.create({
      data: {
        id: generateId(),
        userId: admin.id,
        accountId: admin.email,
        providerId: 'credential',
        password: await hashPassword(adminPassword),
      },
    });

    console.log(`Admin user created: ${adminEmail}`);
  }

  // 4c. Create staff user
  // Requires STAFF_EMAIL and STAFF_PASSWORD env vars — no fallback values
  const staffEmail = process.env.STAFF_EMAIL;
  const staffPassword = process.env.STAFF_PASSWORD;

  if (!staffEmail || !staffPassword) {
    throw new Error('STAFF_EMAIL and STAFF_PASSWORD env vars are required');
  }

  if (!(await prisma.user.findUnique({ where: { email: staffEmail } }))) {
    const { hashPassword } = await import('better-auth/crypto');
    const { generateId } = await import('@better-auth/core/utils/id');

    const staff = await prisma.user.create({
      data: {
        id: generateId(),
        email: staffEmail,
        name: 'Staff',
        role: 'staff',
      },
    });

    await prisma.account.create({
      data: {
        id: generateId(),
        userId: staff.id,
        accountId: staff.email,
        providerId: 'credential',
        password: await hashPassword(staffPassword),
      },
    });

    console.log(`Staff user created: ${staffEmail}`);
  }

  // 5. Create Reviews for courts (all referencing the same test user)
  const reviews = [
    {
      courtId: court1.id,
      userId: testUser.id,
      rating: 4.5,
      comment: 'Championship-size court with great lighting and clean facilities.',
    },
    {
      courtId: court1.id,
      userId: testUser.id,
      rating: 5.0,
      comment: 'Amazing experience! The court was well-maintained.',
    },
    {
      courtId: court2.id,
      userId: testUser.id,
      rating: 4.0,
      comment: 'Good court for the price. A bit crowded on weekends.',
    },
    {
      courtId: court3.id,
      userId: testUser.id,
      rating: 4.8,
      comment: 'Professional-grade tennis court. Loved the acrylic surface!',
    },
    {
      courtId: court4.id,
      userId: testUser.id,
      rating: 4.2,
      comment: 'Great practice court. Ball machine is a nice touch.',
    },
  ];

  for (const review of reviews) {
    await prisma.review.create({ data: review });
  }

  console.log("Seed completed successfully!");
  console.log(`Created: 4 sport types, 2 venues, 6 courts, ${6 * 7} operating hours, ${reviews.length} reviews, 1 admin, 1 staff`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
