import { Router, type NextFunction, type Request, type Response } from "express";
import { prisma } from "../../lib/prisma";
import { verifyAdmin, verifyOwnerOrAdmin, verifyToken } from "../../middleware/auth";

const router = Router();
router.use(verifyToken);

router.get("/player", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const playerId = req.user!.id;
    const bookings = await prisma.booking.findMany({
      where: { playerId },
      include: {
        turf: { select: { name: true, sportType: true, city: true } },
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const totalBookings = bookings.length;
    const upcomingCount = bookings.filter((b) =>
      ["PENDING", "PAID", "APPROVED"].includes(b.status)
    ).length;
    const completedCount = bookings.filter((b) => b.status === "COMPLETED").length;
    const totalSpent = bookings
      .filter((b) => b.payment?.status === "SUCCEEDED")
      .reduce((sum, b) => sum + b.totalAmount, 0);

    const bySportMap = new Map<string, number>();
    for (const b of bookings) {
      const key = b.turf.sportType;
      bySportMap.set(key, (bySportMap.get(key) ?? 0) + 1);
    }
    const bookingsBySport = Array.from(bySportMap.entries()).map(([sport, count]) => ({
      sport,
      count,
    }));

    res.json({
      success: true,
      data: {
        stats: {
          totalBookings,
          upcomingCount,
          completedCount,
          totalSpent,
        },
        bookingsBySport,
        recentBookings: bookings.slice(0, 5),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  "/owner",
  verifyOwnerOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ownerId = req.user!.id;
      const [turfs, bookings] = await Promise.all([
        prisma.turf.findMany({
          where: { ownerId },
          include: { _count: { select: { bookings: true } } },
        }),
        prisma.booking.findMany({
          where: { turf: { ownerId } },
          include: {
            turf: { select: { name: true, sportType: true } },
            player: { select: { name: true, email: true } },
            payment: true,
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      const totalTurfs = turfs.length;
      const totalBookings = bookings.length;
      const awaitingApproval = bookings.filter((b) => b.status === "PAID").length;
      const totalRevenue = bookings
        .filter((b) => b.payment?.status === "SUCCEEDED")
        .reduce((sum, b) => sum + b.totalAmount, 0);

      const revenueByTurf = turfs.map((turf) => {
        const revenue = bookings
          .filter((b) => b.turfId === turf.id && b.payment?.status === "SUCCEEDED")
          .reduce((sum, b) => sum + b.totalAmount, 0);
        return {
          name: turf.name.length > 18 ? `${turf.name.slice(0, 18)}…` : turf.name,
          revenue: Math.round(revenue / 100),
          bookings: turf._count.bookings,
        };
      });

      res.json({
        success: true,
        data: {
          stats: {
            totalTurfs,
            totalBookings,
            awaitingApproval,
            totalRevenue,
          },
          revenueByTurf,
          recentBookings: bookings.slice(0, 5),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/admin",
  verifyAdmin,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [totalUsers, blockedUsers, totalTurfs, totalBookings, payments, bookingsByStatusRaw] =
        await Promise.all([
          prisma.user.count(),
          prisma.user.count({ where: { isBlocked: true } }),
          prisma.turf.count(),
          prisma.booking.count(),
          prisma.payment.findMany({
            where: { status: "SUCCEEDED" },
            select: { amount: true, paidAt: true, booking: { select: { turf: { select: { sportType: true } } } } },
          }),
          prisma.booking.groupBy({
            by: ["status"],
            _count: { status: true },
          }),
        ]);

      const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);

      const revenueBySportMap = new Map<string, number>();
      for (const p of payments) {
        const sport = p.booking.turf.sportType;
        revenueBySportMap.set(sport, (revenueBySportMap.get(sport) ?? 0) + p.amount);
      }

      const revenueBySport = Array.from(revenueBySportMap.entries()).map(([sport, cents]) => ({
        sport,
        revenue: Math.round(cents / 100),
      }));

      const bookingsByStatus = bookingsByStatusRaw.map((row) => ({
        status: row.status,
        count: row._count.status,
      }));

      res.json({
        success: true,
        data: {
          stats: {
            totalUsers,
            blockedUsers,
            totalTurfs,
            totalBookings,
            totalRevenue,
            totalPayments: payments.length,
          },
          revenueBySport,
          bookingsByStatus,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
