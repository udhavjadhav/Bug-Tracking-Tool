import "express";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; name: string };
      validatedQuery?: Record<string, unknown>;
      validatedParams?: Record<string, unknown>;
    }
  }
}

export {};
