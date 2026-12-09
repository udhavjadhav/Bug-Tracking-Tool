import type { NextFunction, Request, Response } from "express";
import { assertWorkspaceMember } from "../utils/access";
import { ApiError } from "../utils/ApiError";
import { verifyToken } from "../utils/token";

function userFromToken(token: string): { id: string; email: string; name: string } {
  const payload = verifyToken(token);
  const id = payload.id || payload.sub;
  if (!id) throw ApiError.unauthorized("Invalid token");
  return { id, email: payload.email ?? "", name: payload.name ?? "" };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw ApiError.unauthorized("Authentication required");
    req.user = userFromToken(header.slice(7));
    next();
  } catch (err) {
    next(err);
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      req.user = userFromToken(header.slice(7));
    } catch {
      /* unauthenticated request continues */
    }
  }
  next();
}

export function resolveWorkspaceId(req: Request): string | undefined {
  const fromParams = (req.params?.workspaceId as string | undefined) ?? (req.params?.id as string | undefined);
  const fromBody = (req.body as Record<string, unknown> | undefined)?.workspaceId;
  const fromQuery = (req.query as Record<string, unknown> | undefined)?.workspaceId;
  const value = fromParams ?? fromBody ?? fromQuery;
  return value ? String(value) : undefined;
}

export function requireWorkspaceMember(req: Request, _res: Response, next: NextFunction): void {
  const workspaceId = resolveWorkspaceId(req);
  if (!workspaceId || !req.user) return next();
  assertWorkspaceMember(req.user.id, workspaceId)
    .then(() => next())
    .catch(next);
}

export function requireWorkspaceRole(roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const workspaceId = resolveWorkspaceId(req);
    if (!workspaceId || !req.user) return next();
    assertWorkspaceMember(req.user.id, workspaceId, roles)
      .then(() => next())
      .catch(next);
  };
}
