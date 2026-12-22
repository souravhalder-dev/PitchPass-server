import type { NextFunction, Request, Response } from "express";
import * as bookingService from "./booking.service";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingService.createBooking(req.user!.id, req.body);
    res.status(201).json({
      success: true,
      message: "Booking reserved. Complete payment to confirm your slot.",
      data: { booking },
    });
  } catch (err) {
    next(err);
  }
}

export async function listMine(req: Request, res: Response, next: NextFunction) {
  try {
    const items = await bookingService.listMyBookings(req.user!.id);
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}

export async function listForOwner(req: Request, res: Response, next: NextFunction) {
  try {
    const items = await bookingService.listOwnerBookings(req.user!.id);
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}

export async function listAll(_req: Request, res: Response, next: NextFunction) {
  try {
    const items = await bookingService.listAllBookings();
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingService.getBookingById(String(req.params.id), req.user!);
    res.json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingService.updateBookingNotes(
      String(req.params.id),
      req.body,
      req.user!
    );
    res.json({
      success: true,
      message: "Booking updated.",
      data: { booking },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingService.updateBookingStatus(
      String(req.params.id),
      req.body,
      req.user!
    );
    res.json({
      success: true,
      message: `Booking status updated to ${booking.status}.`,
      data: { booking },
    });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await bookingService.deleteBooking(String(req.params.id), req.user!);
    res.json({ success: true, message: "Booking deleted." });
  } catch (err) {
    next(err);
  }
}
