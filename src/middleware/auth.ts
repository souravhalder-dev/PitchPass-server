import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import { verifyAuthToken } from "../utils/jwt";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
  phone: string | null;
  isBlocked: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

/**
 * Verifies the JWT on every private endpoint AND checks the database
 * to make sure the user still exists, is not blocked, and has the latest role.
 */
export async function verifyToken(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError(401, "Authentication required. Please log in.", "UNAUTHORIZED");
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch {
      throw new AppError(401, "Invalid or expired session token.", "INVALID_TOKEN");
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        phone: true,
        isBlocked: true,
      },
    });

    if (!user) {
      throw new AppError(401, "Account no longer exists.", "USER_NOT_FOUND");
    }

    if (user.isBlocked) {
      throw new AppError(
        403,
        "Your account has been blocked by an administrator.",
        "ACCOUNT_BLOCKED"
      );
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Role-checking middleware factory.
 * Even with a valid JWT, callers whose role is not in `allowedRoles` receive 403.
 */
export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, "Authentication required.", "UNAUTHORIZED"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          `Access denied. Required role: ${allowedRoles.join(" or ")}.`,
          "FORBIDDEN"
        )
      );
    }

    next();
  };
}

export const verifyAdmin = requireRole("ADMIN");
export const verifyOwnerOrAdmin = requireRole("OWNER", "ADMIN");
