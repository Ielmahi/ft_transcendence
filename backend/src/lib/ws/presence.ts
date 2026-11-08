import type { WebSocket } from "ws";

declare module "fastify" {
  interface FastifyInstance {
    isUserOnline(userId: string): boolean;
  }
}

interface Connection {
  userId: string;
  expiresAt: number;
  alive: boolean;
  onPong: () => void;
  onClose: () => void;
}

const uuidFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEARTBEAT_MS = 30_000;

export function createPresence(onChange: () => void = () => {}) {
  // Every app has its own tracker. A socket belongs to one verified identity.
  const connections = new Map<WebSocket, Connection>();
  const onlineUsers = new Set<string>();
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  function updatePresence(userId: string) {
    const online = Array.from(connections).some(([socket, connection]) =>
      connection.userId === userId && socket.readyState === socket.OPEN && connection.expiresAt > Date.now()
    );
    if (online === onlineUsers.has(userId)) return;
    if (online) onlineUsers.add(userId);
    else onlineUsers.delete(userId);
    if (!closed) onChange();
  }

  function removeConnection(socket: WebSocket) {
    const connection = connections.get(socket);
    if (connection === undefined) return;
    connections.delete(socket);
    socket.removeListener("pong", connection.onPong);
    socket.removeListener("close", connection.onClose);
    if (connections.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
    updatePresence(connection.userId);
  }

  function isConnected(socket: WebSocket, connection: Connection) {
    if (socket.readyState !== socket.OPEN) {
      removeConnection(socket);
      return false;
    }
    if (connection.expiresAt <= Date.now()) {
      removeConnection(socket);
      socket.close(1008, "Access token expired");
      return false;
    }
    return true;
  }

  function heartbeat() {
    for (const [socket, connection] of connections) {
      if (!isConnected(socket, connection)) continue;
      if (!connection.alive) {
        removeConnection(socket);
        socket.terminate();
        continue;
      }
      connection.alive = false;
      try {
        socket.ping((error?: Error) => {
          if (error) {
            removeConnection(socket);
            socket.terminate();
          }
        });
      } catch {
        removeConnection(socket);
        socket.terminate();
      }
    }
  }

  function trackConnection(socket: WebSocket, user: { id: string; expiresAt: number }) {
    // Routes call this only after validating the token and account.
    if (closed || connections.has(socket) || socket.readyState !== socket.OPEN) return;
    if (!uuidFormat.test(user.id) || !Number.isFinite(user.expiresAt) || user.expiresAt <= Date.now()) return;

    const connection: Connection = {
      userId: user.id.toLowerCase(), expiresAt: user.expiresAt, alive: true,
      onPong: () => { connection.alive = true; },
      onClose: () => removeConnection(socket)
    };
    connections.set(socket, connection);
    socket.on("pong", connection.onPong);
    socket.once("close", connection.onClose);
    updatePresence(connection.userId);
    if (timer === undefined) {
      timer = setInterval(heartbeat, HEARTBEAT_MS);
      timer.unref();
    }
  }

  function isUserOnline(userId: string): boolean {
    if (typeof userId !== "string" || !uuidFormat.test(userId)) return false;
    const id = userId.toLowerCase();
    for (const [socket, connection] of connections) {
      if (connection.userId === id && isConnected(socket, connection)) return true;
    }
    return false;
  }

  function close() {
    closed = true;
    for (const socket of connections.keys()) removeConnection(socket);
    onlineUsers.clear();
  }

  return { trackConnection, isUserOnline, close };
}

export type Presence = ReturnType<typeof createPresence>;
