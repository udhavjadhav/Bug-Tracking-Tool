/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError";

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  let status = 500;
  let message = "Internal server error";
  let errors: unknown;

  if (err instanceof ApiError) {
    status = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err?.name === "ValidationError") {
    status = 400;
    message = "Validation failed";
    errors = Object.values(err.errors ?? {}).map((e: any) => ({ path: e.path, message: e.message }));
  } else if (err?.name === "CastError") {
    status = 404;
    message = "Resource not found";
  } else if (err?.code === 11000) {
    status = 409;
    message = "Duplicate value violates a unique constraint";
    errors = err.keyValue;
  } else if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError" || err?.name === "NotBeforeError") {
    status = 401;
    message = "Invalid or expired token";
  } else if (err?.name === "ZodError") {
    status = 422;
    message = "Validation failed";
    errors = err.issues;
  } else if (typeof err?.statusCode === "number") {
    status = err.statusCode;
    message = err.message ?? message;
  }

  if (status >= 500) console.error("[error]", err);
  return res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) });
}

export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}
