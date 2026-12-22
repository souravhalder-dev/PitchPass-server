import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import type { AuthenticatedUser } from "../../middleware/auth";
import { doTimeRangesOverlap, generateHourlySlots, timeToMinutes } from "../../utils/time";
import type { CreateTurfInput, ListTurfsQuery, UpdateTurfInput } from "./turf.schema";

const DEFAULT_IMAGES = [
  "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=1200&q=80",
];

export async function listTurfs(query: ListTurfsQuery) {
  const { search, sportType, city, minPrice, maxPrice, sort, page, limit } = query;

  const where: Prisma.TurfWhereInput = {
    isActive: true,
    ...(sportType ? { sportType } : {}),
    ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined
      ? {
          pricePerHour: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
            { city: { contains: search, mode: "insensitive" } },
            { address: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  let orderBy: Prisma.TurfOrderByWithRelationInput;
  switch (sort) {
    case "price_asc":
      orderBy = { pricePerHour: "asc" };
      break;
    case "price_desc":
      orderBy = { pricePerHour: "desc" };
      break;
    case "rating_desc":
      orderBy = { rating: "desc" };
      break;
    default:
      orderBy = { createdAt: "desc" };
  }

  const skip = (page - 1) * limit;

  const [items, total, citiesRaw] = await Promise.all([
    prisma.turf.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        owner: { select: { id: true, name: true, avatarUrl: true } },
        _count: { select: { bookings: true } },
      },
    }),
    prisma.turf.count({ where }),
    prisma.turf.findMany({
      where: { isActive: true },
      select: { city: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    }),
  ]);

  return {
    items,
    cities: citiesRaw.map((c) => c.city),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listOwnerTurfs(ownerId: string) {
  return prisma.turf.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { bookings: true } },
    },
  });
}

export async function getTurfById(id: string) {
  const turf = await prisma.turf.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true, phone: true, avatarUrl: true } },
      _count: { select: { bookings: true } },
    },
  });

  if (!turf) {
    throw new AppError(404, "Turf not found.", "TURF_NOT_FOUND");
  }

  return turf;
}

export async function getTurfAvailability(turfId: string, date: string) {
  const turf = await prisma.turf.findUnique({
    where: { id: turfId },
    select: { id: true, openTime: true, closeTime: true, pricePerHour: true, isActive: true },
  });

  if (!turf) {
    throw new AppError(404, "Turf not found.", "TURF_NOT_FOUND");
  }

  const activeBookings = await prisma.booking.findMany({
    where: {
      turfId,
      bookingDate: date,
      status: { in: ["PENDING", "PAID", "APPROVED", "COMPLETED"] },
    },
    select: { startTime: true, endTime: true, status: true },
  });

  const slots = generateHourlySlots(turf.openTime, turf.closeTime).map((slot) => {
    const conflicting = activeBookings.find((b) =>
      doTimeRangesOverlap(slot.startTime, slot.endTime, b.startTime, b.endTime)
    );
    return {
      ...slot,
      isAvailable: !conflicting,
      status: conflicting?.status ?? null,
      price: turf.pricePerHour,
    };
  });

  return {
    turfId,
    date,
    openTime: turf.openTime,
    closeTime: turf.closeTime,
    slots,
  };
}

export async function createTurf(ownerId: string, input: CreateTurfInput) {
  if (timeToMinutes(input.openTime) >= timeToMinutes(input.closeTime)) {
    throw new AppError(400, "Closing time must be later than opening time.", "INVALID_HOURS");
  }

  return prisma.turf.create({
    data: {
      ...input,
      ownerId,
      images: input.images.length > 0 ? input.images : DEFAULT_IMAGES,
    },
    include: {
      owner: { select: { id: true, name: true, avatarUrl: true } },
    },
  });
}

export async function updateTurf(id: string, input: UpdateTurfInput, actor: AuthenticatedUser) {
  const existing = await prisma.turf.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Turf not found.", "TURF_NOT_FOUND");
  }

  if (existing.ownerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "You can only edit your own turfs.", "FORBIDDEN");
  }

  const nextOpen = input.openTime ?? existing.openTime;
  const nextClose = input.closeTime ?? existing.closeTime;
  if (timeToMinutes(nextOpen) >= timeToMinutes(nextClose)) {
    throw new AppError(400, "Closing time must be later than opening time.", "INVALID_HOURS");
  }

  return prisma.turf.update({
    where: { id },
    data: input,
    include: {
      owner: { select: { id: true, name: true, avatarUrl: true } },
    },
  });
}

export async function deleteTurf(id: string, actor: AuthenticatedUser) {
  const existing = await prisma.turf.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Turf not found.", "TURF_NOT_FOUND");
  }

  if (existing.ownerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "You can only delete your own turfs.", "FORBIDDEN");
  }

  await prisma.turf.delete({ where: { id } });
  return { id };
}
