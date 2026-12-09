/* eslint-disable @typescript-eslint/no-explicit-any */
import bcrypt from "bcryptjs";
import type { AuthResponse } from "@frugal/shared-types";
import { loginSchema, registerSchema } from "@frugal/shared-validation";
import type { z } from "zod";
import { env } from "../../config/env";
import { ApiError } from "../../utils/ApiError";
import { uniqueSlug } from "../../utils/http";
import { userToDTO } from "../../utils/mappers";
import {
  hashToken,
  randomToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../utils/token";
import { WorkspaceMember } from "../members/members.model";
import { UserSettings } from "../settings/settings.model";
import { User } from "../users/users.model";
import { userRepository } from "../users/users.repository";
import { Workspace } from "../workspaces/workspaces.model";
import { refreshTokenRepository } from "./auth.repository";
import { RefreshToken } from "./refreshToken.model";

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;

export interface TokenContext {
  userAgent?: string;
  ip?: string;
}

function parseDurationMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) return 30 * 24 * 60 * 60 * 1000;
  const amount = parseInt(match[1], 10);
  const unit = match[2];
  const multiplier =
    unit === "s" ? 1000 : unit === "m" ? 60_000 : unit === "h" ? 3_600_000 : 86_400_000;
  return amount * multiplier;
}

function refreshExpiry(): Date {
  return new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));
}

async function issueTokens(user: any, ctx?: TokenContext): Promise<AuthResponse> {
  const dto = userToDTO(user);
  const accessToken = signAccessToken({ id: dto.id, email: dto.email, name: dto.name });
  const refreshToken = signRefreshToken({ id: dto.id, email: dto.email, name: dto.name });
  await RefreshToken.create({
    userId: user._id ?? dto.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: refreshExpiry(),
    userAgent: ctx?.userAgent,
    ip: ctx?.ip,
  });
  return { accessToken, refreshToken, user: dto };
}

function devOnly<T extends Record<string, unknown>>(extra: T): T {
  return env.NODE_ENV === "production" ? ({} as T) : extra;
}

export const authService = {
  async register(
    input: RegisterInput,
    ctx?: TokenContext,
  ): Promise<AuthResponse & Record<string, unknown>> {
    const body = input as any;
    const name: string = body.name ?? body.fullName;
    const email: string = String(body.email).toLowerCase();
    const password: string = body.password;
    if (await userRepository.findByEmail(email))
      throw ApiError.conflict("Email already registered");

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await userRepository.create({ name, email, passwordHash });

    // Email verification token (raw token is only logged / returned in dev).
    const verificationToken = randomToken();
    user.emailVerificationTokenHash = hashToken(verificationToken);
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();
    console.log(
      `[auth] Verify email link for ${email}: ${env.CLIENT_URL}/verify-email?token=${verificationToken}`,
    );

    const slug = await uniqueSlug("My Workspace", async (s) =>
      Boolean(await Workspace.findOne({ slug: s })),
    );
    const workspace = await Workspace.create({ name: "My Workspace", slug, ownerId: user._id });
    await WorkspaceMember.create({ workspaceId: workspace._id, userId: user._id, role: "owner" });
    await UserSettings.create({ userId: user._id });

    const tokens = await issueTokens(user, ctx);
    return { ...tokens, ...devOnly({ devVerificationToken: verificationToken }) };
  },

  async login(input: LoginInput, ctx?: TokenContext): Promise<AuthResponse> {
    const body = input as any;
    const user = await userRepository.findByEmail(String(body.email).toLowerCase());
    const ok = user ? await bcrypt.compare(String(body.password), user.passwordHash) : false;
    if (!user || !ok) throw ApiError.unauthorized("Invalid email or password");
    return issueTokens(user, ctx);
  },

  /** Refresh-token rotation: the presented token is revoked and a new pair issued. */
  async refresh(token: string, ctx?: TokenContext): Promise<AuthResponse> {
    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      throw ApiError.unauthorized("Invalid or expired refresh token");
    }
    const userId = payload.id || payload.sub || "";
    const record = await refreshTokenRepository.findByTokenHash(hashToken(token));
    if (!record) throw ApiError.unauthorized("Invalid refresh token");
    if (record.revokedAt) {
      // Reuse of a rotated token: revoke the whole session family.
      await refreshTokenRepository.revokeAllForUser(userId);
      throw ApiError.unauthorized("Refresh token reuse detected");
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw ApiError.unauthorized("Refresh token expired");
    }
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized("Invalid refresh token");

    record.revokedAt = new Date();
    await record.save();
    return issueTokens(user, ctx);
  },

  async logout(refreshToken?: string): Promise<null> {
    if (refreshToken) {
      const record = await refreshTokenRepository.findByTokenHash(hashToken(refreshToken));
      if (record && !record.revokedAt) {
        record.revokedAt = new Date();
        await record.save();
      }
    }
    return null;
  },

  async forgotPassword(emailRaw: string): Promise<Record<string, unknown>> {
    const email = emailRaw.toLowerCase();
    const user = await User.findOne({ email });
    if (!user) return { sent: true };
    const token = randomToken();
    user.passwordResetTokenHash = hashToken(token);
    user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    console.log(
      `[auth] Password reset link for ${email}: ${env.CLIENT_URL}/reset-password?token=${token}&email=${email}`,
    );
    return { sent: true, ...devOnly({ devResetToken: token }) };
  },

  async resetPassword(token: string, newPassword: string): Promise<{ reset: true }> {
    const user = await User.findOne({ passwordResetTokenHash: hashToken(token) }).select(
      "+passwordResetTokenHash",
    );
    if (
      !user ||
      !user.passwordResetExpiresAt ||
      user.passwordResetExpiresAt.getTime() < Date.now()
    ) {
      throw ApiError.badRequest("Invalid or expired password reset token");
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    await refreshTokenRepository.revokeAllForUser(user._id.toString());
    return { reset: true };
  },

  async verifyEmail(token: string) {
    const user = await User.findOne({ emailVerificationTokenHash: hashToken(token) }).select(
      "+emailVerificationTokenHash",
    );
    if (
      !user ||
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt.getTime() < Date.now()
    ) {
      throw ApiError.badRequest("Invalid or expired verification token");
    }
    user.emailVerifiedAt = new Date();
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();
    return userToDTO(user);
  },

  async resendVerification(userId: string): Promise<Record<string, unknown>> {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized("Session expired, please log in again");
    if (user.emailVerifiedAt) throw ApiError.badRequest("Email already verified");
    const token = randomToken();
    user.emailVerificationTokenHash = hashToken(token);
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();
    console.log(
      `[auth] Verify email link for ${user.email}: ${env.CLIENT_URL}/verify-email?token=${token}`,
    );
    return { sent: true, ...devOnly({ devVerificationToken: token }) };
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    refreshToken?: string,
  ): Promise<{ changed: true }> {
    const user = await User.findById(userId).select("+passwordHash");
    if (!user) throw ApiError.unauthorized("Session expired, please log in again");
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) throw ApiError.unauthorized("Current password is incorrect");
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    await refreshTokenRepository.revokeAllForUser(
      userId,
      refreshToken ? hashToken(refreshToken) : undefined,
    );
    return { changed: true };
  },

  async me(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized("Session expired, please log in again");
    return userToDTO(user);
  },
};
