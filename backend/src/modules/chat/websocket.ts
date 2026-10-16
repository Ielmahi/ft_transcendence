import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { checkBookingAccess } from "./service.ts";
import type { ChatRooms } from "./rooms.ts";
import type { ChatUser } from "./auth.ts";
import { closeSocketOnExpiry } from "./expiry.ts";
import type { Presence } from "../../lib/ws/presence.ts";

const bookingParamsSchema = z.strictObject({ bookingId: z.uuid() });

export async function chatWebsocketRoutes(app: FastifyInstance, options: { rooms: ChatRooms; presence: Presence }) {
  app.get<{ Params: { bookingId: string } }>("/bookings/:bookingId", {
    websocket: true,
    // These checks run before the HTTP connection is upgraded to a WebSocket.
    preValidation: async (request, reply) => {
      const user = app.hasRequestDecorator("user")
        ? request.getDecorator<ChatUser | null>("user")
        : null;

      if (!user?.id || !Number.isFinite(user.expiresAt) || user.expiresAt <= Date.now()) {
        return reply.code(401).send({
          error: { code: "UNAUTHORIZED", message: "Authentication is required" }
        });
      }

      const params = bookingParamsSchema.safeParse(request.params);

      if (!params.success) {
        return reply.code(400).send({
          error: { code: "INVALID_BOOKING_ID", message: "Booking ID must be a valid UUID" }
        });
      }

      try {
        const hasAccess = await checkBookingAccess(params.data.bookingId, user.id);

        // The token may expire while the database access check is running.
        if (user.expiresAt <= Date.now()) {
          return reply.code(401).send({
            error: { code: "UNAUTHORIZED", message: "Access token expired" }
          });
        }

        if (!hasAccess) {
          return reply.code(403).send({
            error: { code: "CHAT_ACCESS_DENIED", message: "You cannot connect to this booking's chat" }
          });
        }
      } catch (error) {
        request.log.error({ err: error }, "Failed to check chat WebSocket access");
        return reply.code(500).send({
          error: { code: "INTERNAL_ERROR", message: "Unable to connect to chat" }
        });
      }
    }
  }, (socket, request) => {
    // Access checks have passed, so this connection can join the booking group.
    const bookingId = request.params.bookingId;
    const user = request.getDecorator<ChatUser>("user");
    options.rooms.addConnection(bookingId, socket, user);
    socket.once("close", () => {
      options.rooms.removeConnection(bookingId, socket);
    });
    closeSocketOnExpiry(socket, user.expiresAt, () => {
      options.rooms.removeConnection(bookingId, socket);
    });
    if (socket.readyState !== socket.OPEN) return;
    options.presence.trackConnection(socket, user);

    // Sending still goes through the validated, booking-scoped HTTP endpoint.
    socket.on("message", () => {
      socket.close(1008, "Send messages using the HTTP endpoint");
    });

    socket.send(JSON.stringify({
      type: "chat.connected",
      bookingId: request.params.bookingId
    }));
  });
}
