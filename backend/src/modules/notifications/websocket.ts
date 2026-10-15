import type { FastifyInstance } from "fastify";
import { closeSocketOnExpiry } from "../chat/expiry.ts";
import { requireNotificationUser, type NotificationUser } from "./auth.ts";
import type { NotificationConnections } from "./connections.ts";

export async function notificationWebsocketRoutes(app: FastifyInstance, options: { connections: NotificationConnections }) {
  app.decorateRequest("user");
  app.addHook("onRequest", requireNotificationUser);

  app.get("/", { websocket: true }, (socket, request) => {
    const user = request.getDecorator<NotificationUser>("user");
    options.connections.addConnection(socket, user);
    const remove = () => options.connections.removeConnection(socket, user.id);
    socket.once("close", remove);
    closeSocketOnExpiry(socket, user.expiresAt, remove);
    if (socket.readyState !== socket.OPEN) return;

    socket.on("message", () => {
      socket.close(1008, "Notifications are sent by the server");
    });
    socket.send(JSON.stringify({ type: "notifications.connected", userId: user.id }));
  });
}
