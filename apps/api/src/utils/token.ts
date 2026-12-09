import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

export interface TokenPayload {
  id: string;
  sub?: string;
  email: string;
  name: string;
}

export function signAccessToken(user: { id: string; email: string; name: string }): string {
  return jwt.sign(
    { id: user.id, sub: user.id, email: user.email, name: user.name },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] },
  );
}

export function verifyAccessToken(token: string): TokenPayload & jwt.JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload & jwt.JwtPayload;
}

/** Backwards-compatible alias (used by socket handshake + auth middleware). */
export const verifyToken = verifyAccessToken;

export function signRefreshToken(user: { id: string; email: string; name: string }): string {
  return jwt.sign(
    {
      id: user.id,
      sub: user.id,
      email: user.email,
      name: user.name,
      type: "refresh",
      jti: crypto.randomUUID(),
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"] },
  );
}

export function verifyRefreshToken(token: string): TokenPayload & jwt.JwtPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload & jwt.JwtPayload;
}

/** SHA-256 hex digest — refresh/reset/verification tokens are stored hashed, never raw. */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Cryptographically random opaque token (password reset, email verification, invitations). */
export function randomToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
