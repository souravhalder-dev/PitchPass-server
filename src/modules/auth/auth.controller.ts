import type { NextFunction, Request, Response } from "express";
import { clearAuthCookie, setAuthCookie } from "../../utils/jwt";
import * as authService from "./auth.service";

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { user, token } = await authService.registerUser(req.body);
    setAuthCookie(res, token);
    res.status(201).json({
      success: true,
      message: "Account created successfully.",
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { user, token } = await authService.loginUser(req.body);
    setAuthCookie(res, token);
    res.json({
      success: true,
      message: "Logged in successfully.",
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
}

export async function googleLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const { user, token } = await authService.loginWithGoogle(req.body);
    setAuthCookie(res, token);
    res.json({
      success: true,
      message: "Google login successful.",
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req: Request, res: Response) {
  clearAuthCookie(res);
  res.json({ success: true, message: "Logged out successfully." });
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getUserProfile(req.user!.id);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.updateUserProfile(req.user!.id, req.body);
    res.json({ success: true, message: "Profile updated.", data: { user } });
  } catch (err) {
    next(err);
  }
}
