import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { verifyAdmin, verifyToken } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

const router = Router();
router.use(verifyToken, verifyAdmin);

const updateRoleSchema = z.object({
  role: z.enum(["PLAYER", "OWNER", "ADMIN"]),
});

const updateBlockSchema = z.object({
  isBlocked: z.boolean(),
});

router.get("/users", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        phone: true,
        isBlocked: true,
        createdAt: true,
        _count: {
          select: { turfs: true, bookings: true },
        },
      },
    });
    res.json({ success: true, data: { items: users } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/users/:id/role",
  validateBody(updateRoleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const targetId = String(req.params.id);
      if (targetId === req.user!.id && req.body.role !== "ADMIN") {
        throw new AppError(400, "You cannot remove your own admin role.", "SELF_DEMOTION_BLOCKED");
      }

      const user = await prisma.user.update({
        where: { id: targetId },
        data: { role: req.body.role },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isBlocked: true,
          createdAt: true,
        },
      });

      res.json({
        success: true,
        message: `Updated ${user.name}'s role to ${user.role}.`,
        data: { user },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/users/:id/block",
  validateBody(updateBlockSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const targetId = String(req.params.id);
      if (targetId === req.user!.id) {
        throw new AppError(400, "You cannot block your own admin account.", "SELF_BLOCK_DENIED");
      }

      const user = await prisma.user.update({
        where: { id: targetId },
        data: { isBlocked: req.body.isBlocked },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isBlocked: true,
          createdAt: true,
        },
      });

      res.json({
        success: true,
        message: user.isBlocked
          ? `${user.name} has been blocked.`
          : `${user.name} has been unblocked.`,
        data: { user },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
