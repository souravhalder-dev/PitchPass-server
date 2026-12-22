import type Stripe from "stripe";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { isStripeConfigured, stripe } from "../../lib/stripe";
import { AppError } from "../../lib/errors";
import type { AuthenticatedUser } from "../../middleware/auth";

export async function createCheckoutSession(bookingId: string, actor: AuthenticatedUser) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      turf: true,
      payment: true,
    },
  });

  if (!booking) {
    throw new AppError(404, "Booking not found.", "BOOKING_NOT_FOUND");
  }

  if (booking.playerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "You can only pay for your own booking.", "FORBIDDEN");
  }

  if (booking.status !== "PENDING") {
    throw new AppError(
      400,
      `Booking is already ${booking.status.toLowerCase()} and cannot be paid again.`,
      "BOOKING_NOT_PAYABLE"
    );
  }

  if (!isStripeConfigured() || !stripe) {
    throw new AppError(
      503,
      "Stripe sandbox keys are not configured. Set STRIPE_SECRET_KEY in server/.env.",
      "STRIPE_NOT_CONFIGURED"
    );
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: actor.email,
    line_items: [
      {
        price_data: {
          currency: env.CURRENCY,
          unit_amount: booking.totalAmount, // Computed strictly on the server
          product_data: {
            name: `${booking.turf.name} — ${booking.bookingDate}`,
            description: `${booking.startTime} to ${booking.endTime} (${booking.durationHrs} hr${booking.durationHrs > 1 ? "s" : ""}) • ${booking.turf.city}`,
            images: booking.turf.images.slice(0, 1),
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      bookingId: booking.id,
      playerId: booking.playerId,
    },
    success_url: `${env.CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/checkout/cancel?booking_id=${booking.id}`,
  });

  await prisma.payment.upsert({
    where: { bookingId: booking.id },
    update: {
      stripeSessionId: session.id,
      amount: booking.totalAmount,
      currency: env.CURRENCY,
      status: "PENDING",
    },
    create: {
      bookingId: booking.id,
      playerId: booking.playerId,
      stripeSessionId: session.id,
      amount: booking.totalAmount,
      currency: env.CURRENCY,
      status: "PENDING",
    },
  });

  return {
    sessionId: session.id,
    checkoutUrl: session.url,
  };
}

/**
 * Mark a booking PAID and payment SUCCEEDED atomically.
 * Safe to call multiple times (idempotent) from both redirect verification and webhook.
 */
async function confirmPaidSession(session: Stripe.Checkout.Session) {
  const bookingId = session.metadata?.bookingId;
  if (!bookingId) {
    throw new AppError(400, "Stripe session is missing booking metadata.", "MISSING_METADATA");
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payment: true },
  });

  if (!booking) {
    throw new AppError(404, "Booking referenced by payment was not found.", "BOOKING_NOT_FOUND");
  }

  // Server-side integrity check: amount paid must match server-calculated booking total.
  if (session.amount_total !== null && session.amount_total !== booking.totalAmount) {
    throw new AppError(400, "Payment amount mismatch detected.", "AMOUNT_MISMATCH");
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;

  return prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        stripeSessionId: session.id,
        stripePaymentId: paymentIntentId,
        status: "SUCCEEDED",
        paidAt: new Date(),
      },
      create: {
        bookingId: booking.id,
        playerId: booking.playerId,
        stripeSessionId: session.id,
        stripePaymentId: paymentIntentId,
        amount: booking.totalAmount,
        currency: session.currency || env.CURRENCY,
        status: "SUCCEEDED",
        paidAt: new Date(),
      },
    });

    const nextStatus = booking.status === "PENDING" ? "PAID" : booking.status;

    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: { status: nextStatus },
      include: {
        turf: {
          select: {
            id: true,
            name: true,
            city: true,
            address: true,
            sportType: true,
            images: true,
          },
        },
        player: { select: { id: true, name: true, email: true } },
        payment: true,
      },
    });

    return { booking: updatedBooking, payment: updatedPayment };
  }, { maxWait: 10000, timeout: 20000 });
}

export async function verifyCheckoutSession(sessionId: string, actor: AuthenticatedUser) {
  if (!isStripeConfigured() || !stripe) {
    throw new AppError(503, "Stripe is not configured on the server.", "STRIPE_NOT_CONFIGURED");
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);

  if (session.payment_status !== "paid") {
    throw new AppError(
      400,
      `Payment is not completed yet (status: ${session.payment_status}).`,
      "PAYMENT_NOT_PAID"
    );
  }

  const bookingId = session.metadata?.bookingId;
  if (!bookingId) {
    throw new AppError(400, "Invalid Stripe session.", "MISSING_METADATA");
  }

  const existingBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!existingBooking) {
    throw new AppError(404, "Booking not found.", "BOOKING_NOT_FOUND");
  }

  if (existingBooking.playerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "You are not allowed to verify this payment.", "FORBIDDEN");
  }

  return confirmPaidSession(session);
}

export async function handleStripeWebhook(rawBody: Buffer, signature: string) {
  if (!isStripeConfigured() || !stripe || !env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(503, "Stripe webhook is not configured.", "WEBHOOK_NOT_CONFIGURED");
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid webhook signature";
    throw new AppError(400, `Webhook signature verification failed: ${message}`, "INVALID_SIGNATURE");
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status === "paid") {
      await confirmPaidSession(session);
    }
  } else if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    const bookingId = session.metadata?.bookingId;
    if (bookingId) {
      await prisma.payment.updateMany({
        where: { bookingId, status: "PENDING" },
        data: { status: "FAILED" },
      });
    }
  }

  return { received: true };
}

export async function listAllPayments() {
  return prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      player: { select: { id: true, name: true, email: true } },
      booking: {
        select: {
          id: true,
          bookingDate: true,
          startTime: true,
          endTime: true,
          status: true,
          turf: { select: { id: true, name: true, city: true, sportType: true } },
        },
      },
    },
  });
}
