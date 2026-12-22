import { Router } from "express";
import { verifyToken } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import * as authController from "./auth.controller";
import {
  googleLoginSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "./auth.schema";

const router = Router();

router.post("/register", validateBody(registerSchema), authController.register);
router.post("/login", validateBody(loginSchema), authController.login);
router.post("/google", validateBody(googleLoginSchema), authController.googleLogin);
router.post("/logout", authController.logout);

router.get("/me", verifyToken, authController.me);
router.patch("/me", verifyToken, validateBody(updateProfileSchema), authController.updateMe);

export default router;
