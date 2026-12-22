import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../lib/errors";
import * as paymentService from "./payment.service";

export async function createCheckout(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await paymentService.createCheckoutSession(req.body.bookingId, req.user!);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function verifySession(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await paymentService.verifyCheckoutSession(req.body.sessionId, req.user!);
    res.json({
      success: true,
      message: "Payment verified and booking confirmed!",
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function webhook(req: Request, res: Response, next: NextFunction) {
  try {
    const sig = req.headers["stripe-signature"];
    if (typeof sig !== "string") {
      throw new AppError(400, "Missing stripe-signature header.", "MISSING_SIGNATURE");
    }
    const result = await paymentService.handleStripeWebhook(req.body as Buffer, sig);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listAll(_req: Request, res: Response, next: NextFunction) {
  try {
    const items = await paymentService.listAllPayments();
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}
