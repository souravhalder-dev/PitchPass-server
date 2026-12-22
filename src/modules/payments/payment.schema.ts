import { z } from "zod";

export const createCheckoutSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required"),
});

export const verifySessionSchema = z.object({
  sessionId: z.string().min(1, "Stripe session ID is required"),
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
export type VerifySessionInput = z.infer<typeof verifySessionSchema>;
