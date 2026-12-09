import mongoose from "mongoose";
import { env } from "./env";

export async function connectDB(): Promise<boolean> {
  try {
    await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    console.log(`[db] Connected to MongoDB: ${mongoose.connection.name} ${env.MONGO_URI}`);
    return true;
  } catch (err) {
    // Do not crash: the HTTP server still listens and /health reports "disconnected".
    console.error("[db] MongoDB connection failed (server will still listen):", err);
    return false;
  }
}

export function isDBConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
