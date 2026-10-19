import type { WebSocket } from "ws";
import type { Message } from "../../generated/prisma/client.js";
import { UserStatus } from "../../generated/prisma/index.js";
import { db } from "../../lib/db.ts";
import type { ChatUser } from "./auth.ts";

export function createChatRooms(onLookupError: (error: unknown) => void = () => {}) {
  // Keep the verified identity and expiry for every connection.
  const rooms = new Map<string, Map<WebSocket, ChatUser>>();

  function addConnection(bookingId: string, socket: WebSocket, user: ChatUser) {
    // UUIDs with uppercase and lowercase letters refer to the same booking.
    const roomId = bookingId.toLowerCase();
    let connections = rooms.get(roomId);

    if (connections === undefined) {
      connections = new Map<WebSocket, ChatUser>();
      rooms.set(roomId, connections);
    }

    connections.set(socket, { ...user });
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

  function disconnectUser(userId: string) {
    for (const [bookingId, connections] of rooms) {
      for (const [socket, user] of connections) {
        if (user.id !== userId) continue;
        removeConnection(bookingId, socket);
        socket.close(1008, "Account is no longer active");
      }
    }
  }

  async function broadcastMessage(message: Message) {
    await broadcastEvent(message.bookingId, {
      type: "chat.message",
      bookingId: message.bookingId,
      message
    });
  }

  async function broadcastRead(bookingId: string, userId: string, readAt: Date) {
    await broadcastEvent(bookingId, { type: "chat.read", bookingId, userId, readAt });
  }

  async function broadcastEvent(bookingId: string, event: object) {
    const payload = JSON.stringify(event);

    const roomId = bookingId.toLowerCase();
    const connections = rooms.get(roomId);
    if (connections === undefined) return;

    function canReceive(socket: WebSocket, user: ChatUser) {
      // Connections can disconnect or expire while the account query runs.
      if (rooms.get(roomId)?.get(socket) !== user) return false;
      if (socket.readyState !== socket.OPEN) {
        removeConnection(bookingId, socket);
        return false;
      }

      // A busy event loop may delay the expiry timer; check again before delivery.
      if (!Number.isFinite(user.expiresAt) || user.expiresAt <= Date.now()) {
        removeConnection(bookingId, socket);
        socket.close(1008, "Access token expired");
        return false;
      }
      return true;
    }

    const recipients = Array.from(connections).filter(([socket, user]) => canReceive(socket, user));
    if (recipients.length === 0) return;

    let activeUserIds: Set<string>;
    try {
      const accounts = await db.user.findMany({
        where: { id: { in: [...new Set(recipients.map(([, user]) => user.id))] } },
        select: { id: true, status: true }
      });
      activeUserIds = new Set(accounts.filter(user => user.status === UserStatus.active).map(user => user.id));
    } catch (error) {
      onLookupError(error);
      // The message is already saved. Stop delivery without undoing that success.
      for (const [socket, user] of recipients) {
        if (!canReceive(socket, user)) continue;
        removeConnection(bookingId, socket);
        socket.close(1011, "Unable to verify chat access");
      }
      return;
    }

    for (const [socket, user] of recipients) {
      if (!canReceive(socket, user)) continue;
      if (!activeUserIds.has(user.id)) {
        disconnectUser(user.id);
        continue;
      }

      // A failed connection must not interrupt delivery to the other sockets.
      try {
        socket.send(payload, error => {
          if (error) {
            removeConnection(bookingId, socket);
            socket.terminate();
          }
        });
      } catch {
        removeConnection(bookingId, socket);
        socket.terminate();
      }
    }
  }

  return { addConnection, removeConnection, getConnections, broadcastMessage, broadcastRead };
}

export type ChatRooms = ReturnType<typeof createChatRooms>;
