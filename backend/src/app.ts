/* Builds the Fastify instance. Kept separate from the listener so tests can
   construct an app without binding a port. */

import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import { checkHealth } from "./lib/health.ts";
import { chatRoutes } from "./modules/chat/routes.ts";
import { chatWebsocketRoutes } from "./modules/chat/websocket.ts";
import { identifyChatUser, selectChatProtocol } from "./modules/chat/auth.ts";
import { createChatRooms } from "./modules/chat/rooms.ts";
import { authRoutes } from "./modules/auth/routes.ts";
import { bookingRoutes } from "./modules/bookings/routes.ts";
import { userRoutes } from "./modules/users/routes.ts";
import { reviewRoutes } from "./modules/reviews/routes.ts";
import { notificationRoutes } from "./modules/notifications/routes.ts";
import { cityRoutes } from "./modules/cities/routes.ts";
import { providerRoutes } from "./modules/providers/routes.ts";
import { BookingService } from "./modules/bookings/service.ts";
import { createNotificationConnections } from "./modules/notifications/connections.ts";
import { notificationWebsocketRoutes } from "./modules/notifications/websocket.ts";
import { selectNotificationProtocol } from "./modules/notifications/auth.ts";
import { createPresence } from "./lib/ws/presence.ts";
import { friendRoutes } from "./modules/friends/routes.ts";
import { ReviewService } from "./modules/reviews/service.ts";
import { db } from "./lib/db.ts";
const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? "info" },
    // nginx terminates TLS and sets the forwarded headers.
    trustProxy: true,
    bodyLimit: UPLOAD_MAX_BYTES + 1024 * 1024,
  });

  await app.register(cookie, {
    secret: process.env.JWT_REFRESH_SECRET ?? "dev",
  });
  await app.register(multipart, { limits: { fileSize: UPLOAD_MAX_BYTES } });
  await app.register(rateLimit, { max: 300, timeWindow: "1 minute" });
  await app.register(websocket, {
    options: {
      handleProtocols: (protocols, request) => {
        const path = request.url?.split("?")[0]?.replace(/\/$/, "");
        return path === "/ws/notifications"
          ? selectNotificationProtocol(protocols)
          : selectChatProtocol(protocols);
      },
    },
  });

  const notificationConnections = createNotificationConnections((error) => {
    app.log.error({ err: error }, "Failed to verify notification recipient");
  });
  const presence = createPresence(() => {
    void notificationConnections.broadcastPresence().catch(error => {
      app.log.error({ err: error }, "Failed to deliver presence update");
    });
  });
  app.decorate("isUserOnline", presence.isUserOnline);
  app.addHook("onClose", async () => {
    presence.close();
  });

  const bookings = new BookingService(
    notificationConnections.publish,
    (error) => {
      app.log.error({ err: error }, "Failed to deliver saved notification");
    },
  );
  const reviews = new ReviewService(db, notificationConnections.publish, error => {
    app.log.error({ err: error }, "Failed to deliver saved review notification");
  });
  await app.register(notificationWebsocketRoutes, {
    prefix: "/ws/notifications",
    connections: notificationConnections,
    presence,
  });

  // This authentication hook applies to chat HTTP and WebSocket routes only.
  await app.register(async (chat) => {
    const rooms = createChatRooms((error) => {
      chat.log.error({ err: error }, "Failed to verify chat recipients");
    });
    chat.decorateRequest("user");
    chat.addHook("onRequest", identifyChatUser);
    await chat.register(chatRoutes, {
      prefix: "/api/v1/chat", rooms,
      onConversationChanged: async bookingId => {
        const booking = await db.booking.findUnique({
          where: { id: bookingId },
          select: { customerId: true, provider: { select: { userId: true } } }
        });
        if (!booking) return;
        const recipients = new Set([booking.customerId, booking.provider.userId]);
        await Promise.all([...recipients].map(userId => notificationConnections.publishEvent(userId, {
          type: "chat.updated", bookingId
        })));
      }
    });
    await chat.register(chatWebsocketRoutes, {
      prefix: "/ws/chat",
      rooms,
      presence,
    });
  });

  // Outside /api/v1: it must answer even when the application is broken.
  app.get("/health", async (_req, reply) => {
    const health = await checkHealth();
    return reply.code(health.status === "ok" ? 200 : 503).send(health);
  });

  await app.register(
    async (api) => {
      api.get("/ping", async () => ({
        pong: true,
        ts: new Date().toISOString(),
      }));

      // Modules register here:
      await api.register(authRoutes, { prefix: "/auth" });
      await api.register(userRoutes, { prefix: "/users" });
      await api.register(friendRoutes, {
        prefix: "/friends",
        notifications: notificationConnections,
      });
      await api.register(bookingRoutes, {
        prefix: "/bookings",
        service: bookings,
      });
      await api.register(reviewRoutes, { service: reviews });
      await api.register(notificationRoutes, { prefix: "/notifications" });
      await api.register(cityRoutes);
      await api.register(providerRoutes, { prefix: "/providers" });
    },
    { prefix: "/api/v1" },
  );

  app.setNotFoundHandler((req, reply) =>
    reply
      .code(404)
      .send({
        error: {
          code: "NOT_FOUND",
          message: `${req.method} ${req.url} not found`,
        },
      }),
  );

  return app;
}
