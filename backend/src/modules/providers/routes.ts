import type { FastifyPluginAsync } from "fastify";
import { searchProvidersQuerySchema, providerIdParamSchema,} from "./schema.ts";
import { searchProviders, getProviderById } from "./service.ts";

export const providerRoutes: FastifyPluginAsync = async (app) => {
    app.get("/", async (request, reply) => {
        const parseResult = searchProvidersQuerySchema.safeParse(request.query);

        if (!parseResult.success) {
            return reply.status(400).send({
                error: "Validation failed",
                issues: parseResult.error.flatten().fieldErrors,
            });
        }

        const result = await searchProviders(parseResult.data);
        return reply.status(200).send(result);
    });

    app.get("/:id", async (request, reply) => {
        const parseResult = providerIdParamSchema.safeParse(request.params);

        if (!parseResult.success) {
            return reply.status(400).send({
                error: "Invalid provider ID format",
                issues: parseResult.error.flatten().fieldErrors,
            });
        }

        const provider = await getProviderById(parseResult.data.id);

        if (!provider) {
            return reply.status(404).send({
                error: "Provider not found",
            });
        }

        return reply.status(200).send(provider);
    });
};