import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { AppError } from "../lib/errors";
import { isProd } from "../config/env";

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, "NOT_FOUND"));
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "A record with this unique value already exists.",
        code: "CONFLICT",
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({
        success: false,
        message: "Requested record was not found.",
        code: "NOT_FOUND",
      });
    }
  }

  console.error("Unhandled server error:", err);
  return res.status(500).json({
    success: false,
    message: isProd ? "Internal server error." : err.message,
    code: "INTERNAL_ERROR",
  });
}
