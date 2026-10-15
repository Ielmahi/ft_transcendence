import type { WebSocket } from "ws";
import type { Notification } from "../../generated/prisma/client.js";
import { UserStatus } from "../../generated/prisma/index.js";
import { db } from "../../lib/db.ts";
import type { NotificationUser } from "./auth.ts";

export function createNotificationConnections(onLookupError: (error: unknown) => void) {
  const users = new Map<string, Map<WebSocket, NotificationUser>>();

  function addConnection(socket: WebSocket, user: NotificationUser) {
    let connections = users.get(user.id);
    if (connections === undefined) {
      connections = new Map();
      users.set(user.id, connections);
    }
    connections.set(socket, { ...user });
  }

  function removeConnection(socket: WebSocket, userId: string) {
    const connections = users.get(userId);
    connections?.delete(socket);
    if (connections?.size === 0) users.delete(userId);
  }

  async function publish(notification: Notification) {
    const connections = users.get(notification.userId);
    if (connections === undefined) return; // Offline users can fetch their list later.

    function canReceive(socket: WebSocket, user: NotificationUser) {
      if (users.get(notification.userId)?.get(socket) !== user) return false;
      if (socket.readyState !== socket.OPEN) {
        removeConnection(socket, user.id);
        return false;
      }
      if (!Number.isFinite(user.expiresAt) || user.expiresAt <= Date.now()) {
        removeConnection(socket, user.id);
        socket.close(1008, "Access token expired");
        return false;
      }
      return true;
    }

    const recipients = Array.from(connections).filter(([socket, user]) => canReceive(socket, user));
    if (recipients.length === 0) return;

    // Recheck the recipient before delivery, just as chat broadcasts do.
    let account;
    try {
      account = await db.user.findUnique({
        where: { id: notification.userId }, select: { id: true, status: true }
      });
    } catch (error) {
      onLookupError(error);
      for (const [socket, user] of recipients) {
        if (!canReceive(socket, user)) continue;
        removeConnection(socket, user.id);
        socket.close(1011, "Unable to verify notification access");
      }
      return;
    }

    if (account === null || account.status !== UserStatus.active) {
      for (const [socket, user] of connections) {
        removeConnection(socket, user.id);
        socket.close(1008, "Account is no longer active");
      }
      return;
    }

    const payload = JSON.stringify({ type: "notification.created", notification });
    for (const [socket, user] of recipients) {
      if (!canReceive(socket, user)) continue;
      try {
        socket.send(payload, error => {
          if (error) {
            removeConnection(socket, user.id);
            socket.terminate();
          }
        });
      } catch {
        removeConnection(socket, user.id);
        socket.terminate();
      }
    }
  }

  return { addConnection, removeConnection, publish };
}

export type NotificationConnections = ReturnType<typeof createNotificationConnections>;
