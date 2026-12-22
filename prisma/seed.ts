import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, SportType, BookingStatus, PaymentStatus } from "@prisma/client";

const prisma = new PrismaClient();

function addDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
}

async function main() {
  console.log("Seeding PitchPass database...");

  const adminHash = await bcrypt.hash("Admin123!", 12);
  const ownerHash = await bcrypt.hash("Owner123!", 12);
  const playerHash = await bcrypt.hash("Player123!", 12);

  // 1. Seed Users
  const admin = await prisma.user.upsert({
    where: { email: "admin@pitchpass.com" },
    update: {},
    create: {
      name: "Alex Morgan (Admin)",
      email: "admin@pitchpass.com",
      passwordHash: adminHash,
      role: Role.ADMIN,
      phone: "+1-555-0100",
    },
  });

  const owner1 = await prisma.user.upsert({
    where: { email: "owner@pitchpass.com" },
    update: {},
    create: {
      name: "Marcus Silva",
      email: "owner@pitchpass.com",
      passwordHash: ownerHash,
      role: Role.OWNER,
      phone: "+1-555-0101",
    },
  });

  const owner2 = await prisma.user.upsert({
    where: { email: "maya@pitchpass.com" },
    update: {},
    create: {
      name: "Maya Chen",
      email: "maya@pitchpass.com",
      passwordHash: ownerHash,
      role: Role.OWNER,
      phone: "+1-555-0102",
    },
  });

  const player1 = await prisma.user.upsert({
    where: { email: "player@pitchpass.com" },
    update: {},
    create: {
      name: "Jordan Lee",
      email: "player@pitchpass.com",
      passwordHash: playerHash,
      role: Role.PLAYER,
      phone: "+1-555-0201",
    },
  });

  const player2 = await prisma.user.upsert({
    where: { email: "samira@pitchpass.com" },
    update: {},
    create: {
      name: "Samira Patel",
      email: "samira@pitchpass.com",
      passwordHash: playerHash,
      role: Role.PLAYER,
      phone: "+1-555-0202",
    },
  });

  // 2. Seed Turfs (8 diverse venues across cities & sports)
  const turfData = [
    {
      id: "turf-emerald-arena",
      ownerId: owner1.id,
      name: "Emerald 7v7 Football Arena",
      description:
        "FIFA-quality 4G artificial turf with pro LED floodlights, shaded dugouts, and clean locker rooms. Ideal for evening leagues and competitive 7-a-side matches.",
      sportType: SportType.FOOTBALL,
      address: "420 Stadium Way, Downtown",
      city: "Austin",
      pricePerHour: 6500,
      openTime: "06:00",
      closeTime: "23:00",
      surfaceType: "4G Artificial Grass",
      capacity: 14,
      rating: 4.9,
      amenities: ["Floodlights", "Locker Rooms", "Free Parking", "Drinking Water", "Scoreboard"],
      images: [
        "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1575361204480-aadea25e6e68?auto=format&fit=crop&w=1200&q=80",
      ],
    },
    {
      id: "turf-skyline-futsal",
      ownerId: owner1.id,
      name: "Skyline Rooftop Futsal",
      description:
        "Panoramic rooftop 5v5 court with cushioned synthetic turf, netting enclosure, and ambient evening lighting overlooking the city skyline.",
      sportType: SportType.FOOTBALL,
      address: "88 Harbor Blvd, Roof Level",
      city: "Seattle",
      pricePerHour: 5500,
      openTime: "07:00",
      closeTime: "22:00",
      surfaceType: "Pro Futsal Turf",
      capacity: 10,
      rating: 4.8,
      amenities: ["Floodlights", "Cafe", "Equipment Rental", "Showers"],
      images: [
        "https://images.unsplash.com/photo-1518604666860-9ed391f76460?auto=format&fit=crop&w=1200&q=80",
      ],
    },
    {
      id: "turf-pavilion-cricket",
      ownerId: owner1.id,
      name: "Pavilion Box Cricket Turf",
      description:
        "Indoor-outdoor netted cricket arena featuring dual bowling lanes, high-bounce astroturf pitch, and spectator seating for weekend tournaments.",
      sportType: SportType.CRICKET,
      address: "15 Parkside Ave",
      city: "Dallas",
      pricePerHour: 5000,
      openTime: "06:00",
      closeTime: "23:00",
      surfaceType: "Astroturf Cricket Pitch",
      capacity: 16,
      rating: 4.7,
      amenities: ["Floodlights", "Ball Machine", "Parking", "Dugout Seating"],
      images: [
        "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80",
      ],
    },
    {
      id: "turf-apex-badminton",
      ownerId: owner2.id,
      name: "Apex Wooden Badminton Hub",
      description:
        "Air-conditioned tournament hall with BWF-certified teakwood flooring and glare-free overhead lighting for singles and doubles play.",
      sportType: SportType.BADMINTON,
      address: "210 Mercer Street",
      city: "Austin",
      pricePerHour: 3000,
      openTime: "06:00",
      closeTime: "22:00",
      surfaceType: "BWF Teakwood + Mat",
      capacity: 4,
      rating: 4.9,
      amenities: ["Air Conditioned", "Racket Rental", "Showers", "Drinking Water"],
      images: [
        "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80",
      ],
    },
    {
      id: "turf-clay-tennis",
      ownerId: owner2.id,
      name: "Grandview Hardcourt Tennis",
      description:
        "Championship-grade acrylic hardcourt surrounded by windscreens, umpire chair, and shaded player benches. Perfect for drills and match play.",
      sportType: SportType.TENNIS,
      address: "742 Ridgeview Rd",
      city: "Denver",
      pricePerHour: 4000,
      openTime: "06:00",
      closeTime: "21:00",
      surfaceType: "Cushioned Acrylic",
      capacity: 4,
      rating: 4.8,
      amenities: ["Floodlights", "Free Parking", "Ball Hopper Rental", "Water Station"],
      images: [
        "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1200&q=80",
      ],
    },
    {
      id: "turf-hoops-loft",
      ownerId: owner2.id,
      name: "Metro Full-Court Basketball",
      description:
        "Indoor maple-floor full court with glass backboards, digital shot clocks, and bleacher seating for pickup games or corporate leagues.",
      sportType: SportType.BASKETBALL,
      address: "330 Foundry Lane",
      city: "Chicago",
      pricePerHour: 6000,
      openTime: "07:00",
      closeTime: "23:00",
      surfaceType: "Hardwood Maple",
      capacity: 10,
      rating: 4.7,
      amenities: ["Air Conditioned", "Scoreboard", "Locker Rooms", "Parking"],
      images: [
        "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80",
      ],
    },
    {
      id: "turf-solstice-padel",
      ownerId: owner2.id,
      name: "Solstice Glass Padel Club",
      description:
        "Panoramic tempered-glass padel court with Mondo Supercourt turf, evening LEDs, and vibrant post-match lounge terrace.",
      sportType: SportType.PADEL,
      address: "55 Sunset Promenade",
      city: "Miami",
      pricePerHour: 7000,
      openTime: "07:00",
      closeTime: "23:00",
      surfaceType: "Mondo Supercourt Turf",
      capacity: 4,
      rating: 5.0,
      amenities: ["Floodlights", "Lounge Cafe", "Paddle Rental", "Showers", "Parking"],
      images: [
        "https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=1200&q=80",
      ],
    },
    {
      id: "turf-northside-football",
      ownerId: owner1.id,
      name: "Northside 5v5 Cage Pitch",
      description:
        "Fast-paced enclosed 5v5 turf pitch designed for quick touches and zero dead time. Great value for student and office teams.",
      sportType: SportType.FOOTBALL,
      address: "904 Oakridge Pkwy",
      city: "Chicago",
      pricePerHour: 4500,
      openTime: "06:00",
      closeTime: "22:00",
      surfaceType: "3G Artificial Grass",
      capacity: 10,
      rating: 4.6,
      amenities: ["Floodlights", "Free Parking", "Drinking Water", "Bibs Included"],
      images: [
        "https://images.unsplash.com/photo-1459865264687-595d652de67e?auto=format&fit=crop&w=1200&q=80",
      ],
    },
  ];

  for (const turf of turfData) {
    await prisma.turf.upsert({
      where: { id: turf.id },
      update: turf,
      create: turf,
    });
  }

  // 3. Seed realistic bookings & verified payments for dashboard charts
  const sampleBookings = [
    {
      id: "booking-sample-1",
      turfId: "turf-emerald-arena",
      playerId: player1.id,
      bookingDate: addDays(-4),
      startTime: "18:00",
      endTime: "20:00",
      durationHrs: 2,
      totalAmount: 13000,
      status: BookingStatus.COMPLETED,
      notes: "Thursday league scrimmage",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: new Date(Date.now() - 4 * 86400000),
    },
    {
      id: "booking-sample-2",
      turfId: "turf-apex-badminton",
      playerId: player1.id,
      bookingDate: addDays(1),
      startTime: "19:00",
      endTime: "20:00",
      durationHrs: 1,
      totalAmount: 3000,
      status: BookingStatus.APPROVED,
      notes: "Doubles warm-up session",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: new Date(Date.now() - 86400000),
    },
    {
      id: "booking-sample-3",
      turfId: "turf-skyline-futsal",
      playerId: player2.id,
      bookingDate: addDays(2),
      startTime: "20:00",
      endTime: "21:00",
      durationHrs: 1,
      totalAmount: 5500,
      status: BookingStatus.PAID,
      notes: "Office team friendly",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: new Date(),
    },
    {
      id: "booking-sample-4",
      turfId: "turf-solstice-padel",
      playerId: player2.id,
      bookingDate: addDays(-1),
      startTime: "17:00",
      endTime: "19:00",
      durationHrs: 2,
      totalAmount: 14000,
      status: BookingStatus.COMPLETED,
      notes: "Weekend padel match",
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: new Date(Date.now() - 2 * 86400000),
    },
    {
      id: "booking-sample-5",
      turfId: "turf-pavilion-cricket",
      playerId: player1.id,
      bookingDate: addDays(3),
      startTime: "16:00",
      endTime: "18:00",
      durationHrs: 2,
      totalAmount: 10000,
      status: BookingStatus.PENDING,
      notes: "Awaiting payment checkout",
      paymentStatus: PaymentStatus.PENDING,
      paidAt: null,
    },
  ];

  for (const item of sampleBookings) {
    const existing = await prisma.booking.findUnique({ where: { id: item.id } });
    if (!existing) {
      await prisma.booking.create({
        data: {
          id: item.id,
          turfId: item.turfId,
          playerId: item.playerId,
          bookingDate: item.bookingDate,
          startTime: item.startTime,
          endTime: item.endTime,
          durationHrs: item.durationHrs,
          totalAmount: item.totalAmount,
          status: item.status,
          notes: item.notes,
          payment: {
            create: {
              playerId: item.playerId,
              stripeSessionId: `cs_test_seed_${item.id}`,
              stripePaymentId:
                item.paymentStatus === PaymentStatus.SUCCEEDED
                  ? `pi_test_seed_${item.id}`
                  : null,
              amount: item.totalAmount,
              currency: "usd",
              status: item.paymentStatus,
              paidAt: item.paidAt,
            },
          },
        },
      });
    }
  }

  console.log("Seed complete!");
  console.log("Demo accounts:");
  console.log("  Admin:  admin@pitchpass.com  / Admin123!");
  console.log("  Owner:  owner@pitchpass.com  / Owner123!");
  console.log("  Player: player@pitchpass.com / Player123!");
  void admin;
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
