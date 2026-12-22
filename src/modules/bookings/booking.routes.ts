import { Router } from "express";
import { verifyAdmin, verifyOwnerOrAdmin, verifyToken } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import * as bookingController from "./booking.controller";
import {
  createBookingSchema,
  updateBookingSchema,
  updateBookingStatusSchema,
} from "./booking.schema";

const router = Router();

router.use(verifyToken);

router.post("/", validateBody(createBookingSchema), bookingController.create);
router.get("/me", bookingController.listMine);
router.get("/owner", verifyOwnerOrAdmin, bookingController.listForOwner);
router.get("/all", verifyAdmin, bookingController.listAll);
router.get("/:id", bookingController.getOne);
router.patch("/:id", validateBody(updateBookingSchema), bookingController.update);
router.patch(
  "/:id/status",
  validateBody(updateBookingStatusSchema),
  bookingController.updateStatus
);
router.delete("/:id", bookingController.remove);

export default router;
