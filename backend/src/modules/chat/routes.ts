import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getMessageHistory, MessageHistoryError, sendMessage, SendMessageError,
  getConversations, markConversationAsRead, ChatReadError } from "./service.ts";
import type { ChatRooms } from "./rooms.ts";
import type { ChatUser } from "./auth.ts";

const bookingParamsSchema = z.strictObject({
  bookingId: z.uuid()
});

const messageBodySchema = z.strictObject({
  text: z.string().trim().min(1).max(2000)
});

const historyQuerySchema = z.strictObject({
  limit: z.string().regex(/^\d+$/).transform(Number)
    .pipe(z.number().int().min(1).max(100)).optional(),
  cursor: z.uuid().optional()
});

export async function chatRoutes(app: FastifyInstance, options: {
  rooms: ChatRooms;
  onConversationChanged?: (bookingId: string) => Promise<void>;
}) {
  async function notifyConversationChanged(bookingId: string) {
    try {
      await options.onConversationChanged?.(bookingId);
    } catch (error) {
      app.log.error({ err: error }, "Failed to deliver conversation update");
    }
  }
  app.get("/ping", async () => {
    return { message: "Chat routes are working!" };
  });

  app.get("/conversations", async (request, reply) => {
    const user = app.hasRequestDecorator("user") ? request.getDecorator<ChatUser | null>("user") : null;
    if (!user?.id) return reply.code(401).send({ error: { code: "UNAUTHORIZED", message: "Authentication is required" } });
    try {
      return await getConversations(user.id);
    } catch (error) {
      request.log.error({ err: error }, "Failed to load conversations");
      return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "Unable to load conversations" } });
    }
  });

  app.post("/bookings/:bookingId/read", async (request, reply) => {
    const user = app.hasRequestDecorator("user") ? request.getDecorator<ChatUser | null>("user") : null;
    if (!user?.id) return reply.code(401).send({ error: { code: "UNAUTHORIZED", message: "Authentication is required" } });
    const params = bookingParamsSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: { code: "INVALID_BOOKING_ID", message: "Booking ID must be a valid UUID" } });
    try {
      const result = await markConversationAsRead(params.data.bookingId, user.id);
      if (result.updatedCount > 0) {
        // The read state is saved first. Socket delivery is best effort.
        try {
          await options.rooms.broadcastRead(params.data.bookingId, user.id, result.readAt);
        } catch (error) {
          request.log.error({ err: error }, "Failed to deliver chat read event");
        }
        await notifyConversationChanged(params.data.bookingId);
      }
      return result;
    } catch (error) {
      if (error instanceof ChatReadError) {
        return reply.code(403).send({ error: { code: error.code, message: error.message } });
      }
      request.log.error({ err: error }, "Failed to mark conversation as read");
      return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "Unable to mark conversation as read" } });
    }
  });

  app.get("/bookings/:bookingId/messages", async (request, reply) => {
    // Auth middleware must set request.user from a verified session or token.
    const user = app.hasRequestDecorator("user")
      ? request.getDecorator<ChatUser | null>("user")
      : null;

    if (!user?.id) {
      return reply.code(401).send({
        error: { code: "UNAUTHORIZED", message: "Authentication is required" }
      });
    }

    const params = bookingParamsSchema.safeParse(request.params);
    const query = historyQuerySchema.safeParse(request.query);

    if (!params.success || !query.success) {
      return reply.code(400).send({
        error: {
          code: "INVALID_HISTORY_REQUEST",
          message: "Expected a booking UUID, a limit between 1 and 100, and an optional cursor UUID"
        }
      });
    }

    try {
      return await getMessageHistory(params.data.bookingId, user.id, query.data);
    } catch (error) {
      if (error instanceof MessageHistoryError) {
        const status = error.code === "CHAT_ACCESS_DENIED" ? 403 : 400;
        return reply.code(status).send({
          error: { code: error.code, message: error.message }
        });
      }

      request.log.error({ err: error }, "Failed to load chat history");
      return reply.code(500).send({
        error: { code: "INTERNAL_ERROR", message: "Unable to load message history" }
      });
    }
  });

  app.post("/bookings/:bookingId/messages", async (request, reply) => {
    // Use the same trusted auth context as the history endpoint.
    const user = app.hasRequestDecorator("user")
      ? request.getDecorator<ChatUser | null>("user")
      : null;

    if (!user?.id) {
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

    const body = messageBodySchema.safeParse(request.body);

    if (!body.success) {
      return reply.code(400).send({
        error: {
          code: "INVALID_MESSAGE",
          message: "Message body must contain only text between 1 and 2000 characters"
        }
      });
    }

    try {
      const message = await sendMessage(params.data.bookingId, user.id, body.data.text);
      // Only saved messages are sent to the booking's connected participants.
      await options.rooms.broadcastMessage(message);
      await notifyConversationChanged(params.data.bookingId);
      return reply.code(201).send({ message });
    } catch (error) {
      if (error instanceof SendMessageError) {
        const status = error.code === "CHAT_ACCESS_DENIED" ? 403 : error.code === "CHAT_CLOSED" ? 409 : 400;
        return reply.code(status).send({
          error: { code: error.code, message: error.message }
        });
      }

      request.log.error({ err: error }, "Failed to save chat message");
      return reply.code(500).send({
        error: { code: "INTERNAL_ERROR", message: "Unable to send message" }
      });
    }
  });
}
