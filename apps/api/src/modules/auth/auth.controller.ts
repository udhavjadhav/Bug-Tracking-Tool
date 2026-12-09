/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Request } from "express";
import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { authService, type TokenContext } from "./auth.service";

function tokenContext(req: Request): TokenContext {
  return { userAgent: req.headers["user-agent"], ip: req.ip };
}

export const authController = {
  register: asyncHandler(async (req, res) => {
    const data = await authService.register(req.body, tokenContext(req));
    sendSuccess(res, data, "Registered successfully", 201);
  }),
  login: asyncHandler(async (req, res) => {
    const data = await authService.login(req.body, tokenContext(req));
    sendSuccess(res, data, "Logged in successfully");
  }),
  // Refresh-token rotation: presents the current refresh token, receives a new pair.
  refresh: asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, any>;
    const header = req.headers.authorization;
    const token: string | undefined =
      body.refreshToken || (header?.startsWith("Bearer ") ? header.slice(7) : undefined);
    if (!token) {
      return res.status(401).json({ success: false, message: "Refresh token required" });
    }
    const data = await authService.refresh(token, tokenContext(req));
    return sendSuccess(res, data, "Token refreshed");
  }),
  logout: asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, any>;
    await authService.logout(body.refreshToken);
    sendSuccess(res, null, "Logged out successfully");
  }),
  forgotPassword: asyncHandler(async (req, res) => {
    const data = await authService.forgotPassword(req.body.email);
    sendSuccess(res, data, "If an account exists for this email, a reset link has been sent");
  }),
  resetPassword: asyncHandler(async (req, res) => {
    const data = await authService.resetPassword(req.body.token, req.body.password);
    sendSuccess(res, data, "Password reset successfully");
  }),
  verifyEmail: asyncHandler(async (req, res) => {
    const data = await authService.verifyEmail(req.body.token);
    sendSuccess(res, data, "Email verified successfully");
  }),
  resendVerification: asyncHandler(async (req, res) => {
    const data = await authService.resendVerification(uid(req));
    sendSuccess(res, data, "Verification email sent");
  }),
  changePassword: asyncHandler(async (req, res) => {
    const data = await authService.changePassword(
      uid(req),
      req.body.currentPassword,
      req.body.newPassword,
      req.body.refreshToken,
    );
    sendSuccess(res, data, "Password changed successfully");
  }),
  me: asyncHandler(async (req, res) => {
    sendSuccess(res, await authService.me(uid(req)));
  }),
};
