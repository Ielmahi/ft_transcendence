import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getMessageHistory, MessageHistoryError, sendMessage, SendMessageError } from "./service.ts";
import type { ChatRooms } from "./rooms.ts";
import type { ChatUser } from "./auth.ts";

const bookingParamsSchema = z.strictObject({
  bookingId: z.uuid()
});

const messageBodySchema = z.strictObject({
  text: z.string().trim().min(1)
});

const historyQuerySchema = z.strictObject({
  limit: z.string().regex(/^\d+$/).transform(Number)
    .pipe(z.number().int().min(1).max(100)).optional(),
  cursor: z.uuid().optional()
});

export async function chatRoutes(app: FastifyInstance, options: { rooms: ChatRooms }) {
  app.get("/ping", async () => {
    return { message: "Chat routes are working!" };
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
          message: "Message body must contain only non-empty text"
        }
      });
    }

    try {
      const message = await sendMessage(params.data.bookingId, user.id, body.data.text);
      // Only saved messages are sent to the booking's connected participants.
      await options.rooms.broadcastMessage(message);
      return reply.code(201).send({ message });
    } catch (error) {
      if (error instanceof SendMessageError) {
        const status = error.code === "CHAT_ACCESS_DENIED" ? 403 : 400;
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
