import type { WebSocket } from "ws";
import type { Message } from "../../generated/prisma/client.js";

export function createChatRooms() {
  // Each booking has its own set of connections. Each server gets its own map.
  const rooms = new Map<string, Set<WebSocket>>();

  function addConnection(bookingId: string, socket: WebSocket) {
    // UUIDs with uppercase and lowercase letters refer to the same booking.
    const roomId = bookingId.toLowerCase();
    let connections = rooms.get(roomId);

    if (connections === undefined) {
      connections = new Set<WebSocket>();
      rooms.set(roomId, connections);
    }

    connections.add(socket);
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
    return Array.from(connections);
  }

  function broadcastMessage(message: Message) {
    const payload = JSON.stringify({
      type: "chat.message",
      bookingId: message.bookingId,
      message
    });

    for (const socket of getConnections(message.bookingId)) {
      if (socket.readyState !== socket.OPEN) {
        removeConnection(message.bookingId, socket);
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
