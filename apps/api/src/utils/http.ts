/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "./ApiError";

export type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

export function asyncHandler(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function sendSuccess(
  res: Response,
  data: unknown,
  message?: string,
  status = 200,
): Response {
  return res.status(status).json({ success: true, data, ...(message ? { message } : {}) });
}

export function uid(req: Request): string {
  if (!req.user?.id) throw ApiError.unauthorized();
  return req.user.id;
}

/** Merged query: validated values (if any) win over raw query strings. */
export function q(req: Request): Record<string, any> {
  return { ...(req.query as Record<string, any>), ...(req.validatedQuery ?? {}) };
}

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(query: Record<string, unknown> | undefined): PaginationParams {
  const page = Math.max(1, parseInt(String(query?.page ?? "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(query?.limit ?? "20"), 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

export function paginationMeta(total: number, page: number, limit: number) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "workspace";
}

export async function uniqueSlug(
  name: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = slugify(name);
  let slug = base;
  let i = 1;
  while (await exists(slug)) {
    i += 1;
    slug = `${base}-${i}`;
  }
  return slug;
}
