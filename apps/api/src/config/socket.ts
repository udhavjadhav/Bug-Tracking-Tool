import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { WorkspaceMember } from "../modules/members/members.model";
import { Project } from "../modules/projects/projects.model";
import { verifyToken } from "../utils/token";
import { env } from "./env";

let io: Server | null = null;

export function initSocket(server: HttpServer): Server {
  io = new Server(server, { cors: { origin: env.CLIENT_URL, credentials: true } });

  io.use((socket, next) => {
    try {
      const header = socket.handshake.headers.authorization;
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (header?.startsWith("Bearer ") ? header.slice(7) : undefined);
      if (!token) return next(new Error("Unauthorized"));
      const payload = verifyToken(token);
      const userId = payload.id || payload.sub;
      if (!userId) return next(new Error("Unauthorized"));
      socket.data.userId = userId;
      return next();
    } catch {
      return next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;
    void socket.join(`user:${userId}`);

    socket.on("workspace:join", async (workspaceId: string) => {
      try {
        const membership = await WorkspaceMember.findOne({ workspaceId, userId });
        if (membership) await socket.join(`workspace:${workspaceId}`);
      } catch {
        /* ignore: REST membership checks remain authoritative */
      }
    });
    socket.on("workspace:leave", async (workspaceId: string) => {
      await socket.leave(`workspace:${workspaceId}`);
    });
    socket.on("project:join", async (projectId: string) => {
      try {
        const project = await Project.findById(projectId).select("workspaceId");
        if (!project) return;
        const membership = await WorkspaceMember.findOne({
          workspaceId: project.workspaceId,
          userId,
        });
        if (membership) await socket.join(`project:${projectId}`);
      } catch {
        /* ignore: REST membership checks remain authoritative */
      }
    });
    socket.on("project:leave", async (projectId: string) => {
      await socket.leave(`project:${projectId}`);
    });
  });

  return io;
}

export function getIO(): Server | null {
  return io;
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  io?.to(`user:${userId}`).emit(event, payload);
}

export function emitToWorkspace(workspaceId: string, event: string, payload: unknown): void {
  io?.to(`workspace:${workspaceId}`).emit(event, payload);
}

export function emitToProject(projectId: string, event: string, payload: unknown): void {
  io?.to(`project:${projectId}`).emit(event, payload);
}
