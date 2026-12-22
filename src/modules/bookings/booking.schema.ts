import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):00$/;

export const createBookingSchema = z.object({
  turfId: z.string().min(1, "Turf ID is required"),
  bookingDate: z.string().regex(dateRegex, "Booking date must be YYYY-MM-DD"),
  startTime: z.string().regex(timeRegex, "Start time must be on the hour (HH:00)"),
  endTime: z.string().regex(timeRegex, "End time must be on the hour (HH:00)"),
  notes: z.string().trim().max(300).optional(),
});

export const updateBookingSchema = z.object({
  notes: z.string().trim().max(300).optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(["APPROVED", "COMPLETED", "CANCELLED"]),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>;
export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusSchema>;
