import { Prisma, type BookingStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import type { AuthenticatedUser } from "../../middleware/auth";
import { doTimeRangesOverlap, isSlotInPast, timeToMinutes } from "../../utils/time";
import type {
  CreateBookingInput,
  UpdateBookingInput,
  UpdateBookingStatusInput,
} from "./booking.schema";

const bookingInclude = {
  turf: {
    select: {
      id: true,
      name: true,
      sportType: true,
      city: true,
      address: true,
      pricePerHour: true,
      images: true,
      ownerId: true,
      owner: { select: { id: true, name: true, email: true } },
    },
  },
  player: {
    select: { id: true, name: true, email: true, phone: true, avatarUrl: true },
  },
  payment: true,
} as const;

/**
 * Create a booking with strict server-side business rules:
 * 1. Turf must exist and be active.
 * 2. Booking must be in the future, 1–4 hours, and within operating hours.
 * 3. Price is always computed on the server from the DB hourly rate.
 * 4. No double booking — checked inside a serializable Prisma transaction.
 */
export async function createBooking(playerId: string, input: CreateBookingInput) {
  const startMin = timeToMinutes(input.startTime);
  const endMin = timeToMinutes(input.endTime);

  if (endMin <= startMin) {
    throw new AppError(400, "End time must be after start time.", "INVALID_TIME_RANGE");
  }

  const durationMinutes = endMin - startMin;
  if (durationMinutes % 60 !== 0) {
    throw new AppError(400, "Bookings must be in full-hour increments.", "INVALID_DURATION");
  }

  const durationHrs = durationMinutes / 60;
  if (durationHrs < 1 || durationHrs > 4) {
    throw new AppError(400, "Each booking must be between 1 and 4 hours.", "INVALID_DURATION");
  }

  if (isSlotInPast(input.bookingDate, input.startTime)) {
    throw new AppError(400, "Cannot book a date or time slot in the past.", "PAST_SLOT");
  }

  return prisma.$transaction(
    async (tx) => {
      const turf = await tx.turf.findUnique({ where: { id: input.turfId } });
      if (!turf || !turf.isActive) {
        throw new AppError(404, "This turf is not available for booking.", "TURF_UNAVAILABLE");
      }

      if (
        startMin < timeToMinutes(turf.openTime) ||
        endMin > timeToMinutes(turf.closeTime)
      ) {
        throw new AppError(
          400,
          `Selected time must be within operating hours (${turf.openTime}–${turf.closeTime}).`,
          "OUTSIDE_OPERATING_HOURS"
        );
      }

      const activeBookings = await tx.booking.findMany({
        where: {
          turfId: input.turfId,
          bookingDate: input.bookingDate,
          status: { in: ["PENDING", "PAID", "APPROVED", "COMPLETED"] },
        },
        select: { id: true, startTime: true, endTime: true },
      });

      const hasConflict = activeBookings.some((existing) =>
        doTimeRangesOverlap(
          input.startTime,
          input.endTime,
          existing.startTime,
          existing.endTime
        )
      );

      if (hasConflict) {
        throw new AppError(
          409,
          "That time slot is already booked. Please choose a different slot.",
          "SLOT_ALREADY_BOOKED"
        );
      }

      // Price is computed strictly on the server from DB rate.
      const totalAmount = turf.pricePerHour * durationHrs;

      return tx.booking.create({
        data: {
          turfId: input.turfId,
          playerId,
          bookingDate: input.bookingDate,
          startTime: input.startTime,
          endTime: input.endTime,
          durationHrs,
          totalAmount,
          status: "PENDING",
          notes: input.notes || null,
          payment: {
            create: {
              playerId,
              amount: totalAmount,
              currency: "usd",
              status: "PENDING",
            },
          },
        },
        include: bookingInclude,
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10000,
      timeout: 20000,
    }
  );
}

export async function listMyBookings(playerId: string) {
  return prisma.booking.findMany({
    where: { playerId },
    orderBy: [{ createdAt: "desc" }],
    include: bookingInclude,
  });
}

export async function listOwnerBookings(ownerId: string) {
  return prisma.booking.findMany({
    where: { turf: { ownerId } },
    orderBy: [{ createdAt: "desc" }],
    include: bookingInclude,
  });
}

export async function listAllBookings() {
  return prisma.booking.findMany({
    orderBy: [{ createdAt: "desc" }],
    include: bookingInclude,
  });
}

export async function getBookingById(id: string, actor: AuthenticatedUser) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError(404, "Booking not found.", "BOOKING_NOT_FOUND");
  }

  const isPlayer = booking.playerId === actor.id;
  const isOwner = booking.turf.ownerId === actor.id;
  const isAdmin = actor.role === "ADMIN";

  if (!isPlayer && !isOwner && !isAdmin) {
    throw new AppError(403, "You do not have access to this booking.", "FORBIDDEN");
  }

  return booking;
}

export async function updateBookingNotes(
  id: string,
  input: UpdateBookingInput,
  actor: AuthenticatedUser
) {
  const existing = await prisma.booking.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Booking not found.", "BOOKING_NOT_FOUND");
  }

  if (existing.playerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "You can only edit your own bookings.", "FORBIDDEN");
  }

  return prisma.booking.update({
    where: { id },
    data: { notes: input.notes ?? null },
    include: bookingInclude,
  });
}

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ["CANCELLED"],
  PAID: ["APPROVED", "CANCELLED"],
  APPROVED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function updateBookingStatus(
  id: string,
  input: UpdateBookingStatusInput,
  actor: AuthenticatedUser
) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { turf: { select: { ownerId: true } }, payment: true },
  });

  if (!booking) {
    throw new AppError(404, "Booking not found.", "BOOKING_NOT_FOUND");
  }

  const isPlayer = booking.playerId === actor.id;
  const isOwner = booking.turf.ownerId === actor.id;
  const isAdmin = actor.role === "ADMIN";

  const allowedNext = ALLOWED_TRANSITIONS[booking.status];
  if (!allowedNext.includes(input.status)) {
    throw new AppError(
      400,
      `Cannot transition booking from ${booking.status} to ${input.status}.`,
      "INVALID_STATUS_TRANSITION"
    );
  }

  // Enforce role permissions per transition
  if (input.status === "APPROVED" || input.status === "COMPLETED") {
    if (!isOwner && !isAdmin) {
      throw new AppError(
        403,
        "Only the turf owner or an admin can approve or complete bookings.",
        "FORBIDDEN"
      );
    }
  }

  if (input.status === "CANCELLED") {
    if (!isPlayer && !isOwner && !isAdmin) {
      throw new AppError(403, "You are not allowed to cancel this booking.", "FORBIDDEN");
    }
    if (isPlayer && !isOwner && !isAdmin && booking.status === "APPROVED") {
      throw new AppError(
        400,
        "Approved bookings must be cancelled by the turf owner.",
        "CANCELLATION_RESTRICTED"
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.booking.update({
      where: { id },
      data: { status: input.status },
      include: bookingInclude,
    });

    if (
      input.status === "CANCELLED" &&
      booking.payment &&
      booking.payment.status === "SUCCEEDED"
    ) {
      await tx.payment.update({
        where: { id: booking.payment.id },
        data: { status: "REFUNDED" },
      });
    }

    return updated;
  }, { maxWait: 10000, timeout: 20000 });
}

export async function deleteBooking(id: string, actor: AuthenticatedUser) {
  const existing = await prisma.booking.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Booking not found.", "BOOKING_NOT_FOUND");
  }

  const isOwner = existing.playerId === actor.id;
  const isAdmin = actor.role === "ADMIN";

  if (!isOwner && !isAdmin) {
    throw new AppError(403, "You can only delete your own bookings.", "FORBIDDEN");
  }

  if (!isAdmin && existing.status !== "PENDING" && existing.status !== "CANCELLED") {
    throw new AppError(
      400,
      "Only pending or cancelled bookings can be deleted.",
      "CANNOT_DELETE_CONFIRMED"
    );
  }

  await prisma.booking.delete({ where: { id } });
  return { id };
}
