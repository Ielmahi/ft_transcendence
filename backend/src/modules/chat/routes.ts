import type { FastifyInstance } from "fastify";

export async function chatRoutes(app: FastifyInstance) {
  app.get("/ping", async () => {
    return { message: "Chat routes are working!" };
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
