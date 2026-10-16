import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireNotificationUser } from "./auth.ts";
import { getNotifications, markNotificationAsRead, NotificationListError, NotificationReadError } from "./service.ts";

const notificationParamsSchema = z.strictObject({
  notificationId: z.uuid()
});

const listQuerySchema = z.strictObject({
  limit: z.string().regex(/^\d+$/).transform(Number)
    .pipe(z.number().int().min(1).max(100)).optional(),
  cursor: z.uuid().optional()
});

export async function notificationRoutes(app: FastifyInstance) {
  // Fastify keeps this decorator and authentication hook inside this module.
  app.decorateRequest("user");
  app.addHook("onRequest", requireNotificationUser);

  app.patch("/:notificationId/read", async (request, reply) => {
    const user = request.getDecorator<{ id: string }>("user");
    const params = notificationParamsSchema.safeParse(request.params);

    if (!params.success) {
      return reply.code(400).send({
        error: { code: "INVALID_NOTIFICATION_ID", message: "Notification ID must be a valid UUID" }
      });
    }

    try {
      const notification = await markNotificationAsRead(user.id, params.data.notificationId);
      return { notification };
    } catch (error) {
      if (error instanceof NotificationReadError) {
        const status = error.code === "NOTIFICATION_NOT_FOUND" ? 404 : 400;
        return reply.code(status).send({
          error: { code: error.code, message: error.message }
        });
      }

      request.log.error({ err: error }, "Failed to mark notification as read");
      return reply.code(500).send({
        error: { code: "INTERNAL_ERROR", message: "Unable to mark notification as read" }
      });
    }
  });

  app.get("/", async (request, reply) => {
    const user = request.getDecorator<{ id: string }>("user");
    const query = listQuerySchema.safeParse(request.query);

    if (!query.success) {
      return reply.code(400).send({
        error: {
          code: "INVALID_NOTIFICATION_REQUEST",
          message: "Expected a limit between 1 and 100 and an optional cursor UUID"
        }
      });
    }

    try {
      return await getNotifications(user.id, query.data);
    } catch (error) {
      if (error instanceof NotificationListError) {
        return reply.code(400).send({
          error: { code: error.code, message: error.message }
        });
      }

      request.log.error({ err: error }, "Failed to load notifications");
      return reply.code(500).send({
        error: { code: "INTERNAL_ERROR", message: "Unable to load notifications" }
      });
    }
  });
}
