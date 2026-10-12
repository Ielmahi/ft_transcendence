import type { FastifyPluginAsync } from "fastify";
import { cityService } from "./service.ts";

export const cityRoutes: FastifyPluginAsync = async (app) => {
  app.get("/cities", async (_req, reply) => {
    const cities = await cityService.getAllCities();

    reply.header("Cache-Control", "public, max-age=3600");
    return reply.status(200).send({ data: cities });
  });
};