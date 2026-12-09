import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/frugal"),
  JWT_SECRET: z.string().min(1).default("dev-only-secret-change-me"),
  JWT_EXPIRES_IN: z.string().min(1).default("7d"),
  JWT_REFRESH_SECRET: z.string().min(1).default("dev-only-refresh-secret-change-me"),
  JWT_REFRESH_EXPIRES_IN: z.string().min(1).default("30d"),
  CLIENT_URL: z.string().url().default("http://localhost:5173"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export const env = envSchema.parse(process.env);
export type Env = z.infer<typeof envSchema>;

if (env.JWT_SECRET === "dev-only-secret-change-me") {
  console.warn(
    "[env] JWT_SECRET is using the dev-only default. Set a strong JWT_SECRET in production.",
  );
}
if (env.JWT_REFRESH_SECRET === "dev-only-refresh-secret-change-me") {
  console.warn(
    "[env] JWT_REFRESH_SECRET is using the dev-only default. Set a strong JWT_REFRESH_SECRET in production.",
  );
}

if (
  env.NODE_ENV === "production" &&
  (env.JWT_SECRET === "dev-only-secret-change-me" ||
    env.JWT_REFRESH_SECRET === "dev-only-refresh-secret-change-me")
) {
  throw new Error("JWT_SECRET and JWT_REFRESH_SECRET must be set to strong values in production");
}
