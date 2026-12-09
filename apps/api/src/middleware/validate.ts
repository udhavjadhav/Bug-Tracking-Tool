import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";
import { ApiError } from "../utils/ApiError";

export function validate(schema: ZodTypeAny, source: "body" | "query" | "params" = "body") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const data =
        source === "body" ? req.body : source === "query" ? req.query : req.params;
      const parsed = schema.safeParse(data ?? {});
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        return next(new ApiError(422, "Validation failed", issues));
      }
      if (source === "body") req.body = parsed.data;
      else if (source === "query") req.validatedQuery = parsed.data as Record<string, unknown>;
      else req.validatedParams = parsed.data as Record<string, unknown>;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
