import type { FastifyInstance } from "fastify";

export async function chatRoutes(app: FastifyInstance) {
  app.get("/ping", async () => {
    return { message: "Chat routes are working!" };
  });
}
