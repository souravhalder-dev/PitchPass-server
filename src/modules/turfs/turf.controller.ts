import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../lib/errors";
import * as turfService from "./turf.service";
import type { ListTurfsQuery } from "./turf.schema";

export async function list(_req: Request, res: Response, next: NextFunction) {
  try {
    const query = res.locals.query as ListTurfsQuery;
    const data = await turfService.listTurfs(query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listMine(req: Request, res: Response, next: NextFunction) {
  try {
    const items = await turfService.listOwnerTurfs(req.user!.id);
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const turf = await turfService.getTurfById(String(req.params.id));
    res.json({ success: true, data: { turf } });
  } catch (err) {
    next(err);
  }
}

export async function availability(req: Request, res: Response, next: NextFunction) {
  try {
    const date = String(req.query.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new AppError(400, "Query param 'date' must be in YYYY-MM-DD format.", "INVALID_DATE");
    }
    const data = await turfService.getTurfAvailability(String(req.params.id), date);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const turf = await turfService.createTurf(req.user!.id, req.body);
    res.status(201).json({
      success: true,
      message: "Turf created successfully.",
      data: { turf },
    });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const turf = await turfService.updateTurf(String(req.params.id), req.body, req.user!);
    res.json({
      success: true,
      message: "Turf updated successfully.",
      data: { turf },
    });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await turfService.deleteTurf(String(req.params.id), req.user!);
    res.json({ success: true, message: "Turf deleted successfully." });
  } catch (err) {
    next(err);
  }
}
