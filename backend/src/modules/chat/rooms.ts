import type { WebSocket } from "ws";
import type { Message } from "../../generated/prisma/client.js";

export function createChatRooms() {
  // Store each booking's connections and their token expiry times per server.
  const rooms = new Map<string, Map<WebSocket, number>>();

  function addConnection(bookingId: string, socket: WebSocket, expiresAt: number) {
    // UUIDs with uppercase and lowercase letters refer to the same booking.
    const roomId = bookingId.toLowerCase();
    let connections = rooms.get(roomId);

    if (connections === undefined) {
      connections = new Map<WebSocket, number>();
      rooms.set(roomId, connections);
    }

    connections.set(socket, expiresAt);
  }

  function removeConnection(bookingId: string, socket: WebSocket) {
    const roomId = bookingId.toLowerCase();
    const connections = rooms.get(roomId);

    if (connections === undefined) return;

    connections.delete(socket);

    if (connections.size === 0) {
      rooms.delete(roomId);
    }
  }

  function getConnections(bookingId: string): WebSocket[] {
    const connections = rooms.get(bookingId.toLowerCase());

    if (connections === undefined) return [];

    // Return a copy so callers cannot change the group's membership directly.
    return Array.from(connections.keys());
  }

  function broadcastMessage(message: Message) {
    const payload = JSON.stringify({
      type: "chat.message",
      bookingId: message.bookingId,
      message
    });

    const connections = rooms.get(message.bookingId.toLowerCase());
    if (connections === undefined) return;

    for (const [socket, expiresAt] of Array.from(connections)) {
      if (socket.readyState !== socket.OPEN) {
        removeConnection(message.bookingId, socket);
        continue;
      }

      // A busy event loop may delay the expiry timer; check again before delivery.
      if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
        removeConnection(message.bookingId, socket);
        socket.close(1008, "Access token expired");
        continue;
      }

      // A failed connection must not interrupt delivery to the other sockets.
      try {
        socket.send(payload, error => {
          if (error) {
            removeConnection(message.bookingId, socket);
            socket.terminate();
          }
        });
      } catch {
        removeConnection(message.bookingId, socket);
        socket.terminate();
      }
    }
  }

  return { addConnection, removeConnection, getConnections, broadcastMessage };
}

export type ChatRooms = ReturnType<typeof createChatRooms>;
