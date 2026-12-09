import { createServer } from "http";
import app from "./app";
import { env } from "./config/env";
import { connectDB, disconnectDB } from "./config/db";
import { getIO, initSocket } from "./config/socket";

const server = createServer(app);
initSocket(server);
void connectDB();

server.listen(env.PORT, () => {
  console.log(`[api] Listening on http://localhost:${env.PORT}`);
  console.log(`[api] Health:    http://localhost:${env.PORT}/health`);
  console.log(`[api] API base:  http://localhost:${env.PORT}/api/v1`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[api] ${signal} received, shutting down...`);
  server.close(async () => {
    getIO()?.close();
    await disconnectDB();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
