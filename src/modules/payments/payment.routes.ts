import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import * as paymentController from "./payment.controller";
import { createCheckoutSchema, verifySessionSchema } from "./payment.schema";

const router = Router();

// Note: Stripe webhook is mounted with express.raw() in app.ts BEFORE express.json().
router.post(
  "/create-checkout-session",
  verifyToken,
  validateBody(createCheckoutSchema),
  paymentController.createCheckout
);
router.post(
  "/verify-session",
  verifyToken,
  validateBody(verifySessionSchema),
  paymentController.verifySession
);
router.get("/admin/all", verifyToken, verifyAdmin, paymentController.listAll);

export default router;
