import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

function socketOrigin(): string {
  const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";
  return apiUrl.replace(/\/api\/v1\/?$/, "");
}

export function connectSocket(token: string): Socket {
  if (socket) {
    if (socket.connected) return socket;
    socket.disconnect();
    socket = null;
  }
  socket = io(socketOrigin(), {
    auth: { token },
    autoConnect: true,
    transports: ["websocket", "polling"],
  });
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}

export function getSocket(): Socket | null {
  return socket;
}

export function joinWorkspaceRoom(workspaceId: string): void {
  socket?.emit("workspace:join", workspaceId);
}

export function joinProjectRoom(projectId: string): void {
  socket?.emit("project:join", projectId);
}
