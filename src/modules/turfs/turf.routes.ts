import { Router } from "express";
import { verifyOwnerOrAdmin, verifyToken } from "../../middleware/auth";
import { validateBody, validateQuery } from "../../middleware/validate";
import * as turfController from "./turf.controller";
import { createTurfSchema, listTurfsQuerySchema, updateTurfSchema } from "./turf.schema";

const router = Router();

// Public browsing routes
router.get("/", validateQuery(listTurfsQuerySchema), turfController.list);
router.get("/mine", verifyToken, verifyOwnerOrAdmin, turfController.listMine);
router.get("/:id/availability", turfController.availability);
router.get("/:id", turfController.getOne);

// Protected owner / admin CRUD routes
router.post(
  "/",
  verifyToken,
  verifyOwnerOrAdmin,
  validateBody(createTurfSchema),
  turfController.create
);
router.patch(
  "/:id",
  verifyToken,
  verifyOwnerOrAdmin,
  validateBody(updateTurfSchema),
  turfController.update
);
router.delete("/:id", verifyToken, verifyOwnerOrAdmin, turfController.remove);

export default router;
