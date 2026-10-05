import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getMessageHistory, MessageHistoryError } from "./service.ts";

const historyParamsSchema = z.strictObject({
  bookingId: z.uuid()
});

const historyQuerySchema = z.strictObject({
  limit: z.string().regex(/^\d+$/).transform(Number)
    .pipe(z.number().int().min(1).max(100)).optional(),
  cursor: z.uuid().optional()
});

export async function chatRoutes(app: FastifyInstance) {
  app.get("/ping", async () => {
    return { message: "Chat routes are working!" };
  });

  app.get("/bookings/:bookingId/messages", async (request, reply) => {
    // Auth middleware must set request.user from a verified session or token.
    const user = app.hasRequestDecorator("user")
      ? request.getDecorator<{ id: string } | null>("user")
      : null;

    if (!user?.id) {
      return reply.code(401).send({
        error: { code: "UNAUTHORIZED", message: "Authentication is required" }
      });
    }

    const params = historyParamsSchema.safeParse(request.params);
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

  app.post<{ Body: { text?: unknown } | null }>("/messages", async (request, reply) => {
    const text = request.body?.text;

    if (typeof text !== "string" || text.trim() === "") {
      return reply.code(400).send({
        error: {
          code: "INVALID_MESSAGE",
          message: "Message text is required"
        }
      });
    }

    return { received: text.trim() };
  });
}
