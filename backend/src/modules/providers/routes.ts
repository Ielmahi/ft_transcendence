import type { FastifyPluginAsync } from "fastify";
import {
  searchProvidersQuerySchema,
  providerIdParamSchema,
  createProviderBodySchema,
  updateProviderBodySchema,
  providerLocaleQuerySchema,
} from "./schema.ts";
import {
  searchProviders,
  getProviderById,
  getProviderProfileByUserId,
  getProviderCityById,
  createProviderProfile,
  getProviderBookingStats,
  updateProviderProfile,
} from "./service.ts";
import { authenticatedUser } from "../../lib/auth/authenticate.ts";
import { Role, Prisma } from "../../generated/prisma/index.js";

export const providerRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async (request, reply) => {
    const parseResult = searchProvidersQuerySchema.safeParse(request.query);

    if (!parseResult.success) {
        return reply.status(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Check your query parameters.",
          details: parseResult.error.issues.map((issue) => ({
            field: issue.path.join("."),
            code: "INVALID_QUERY",
            message: issue.message,
          })),
        },
      });
    }

    const result = await searchProviders(parseResult.data);
    return reply.status(200).send(result);
  });

  app.get("/:id", async (request, reply) => {
    const parseResult = providerIdParamSchema.safeParse(request.params);

    if (!parseResult.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Provide a valid cleaner profile ID.",
        },
      });
    }
    const localeResult = providerLocaleQuerySchema.safeParse(request.query);

    if (!localeResult.success) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Locale must be fr, ar, or en.",
        },
      });
    }
    const provider = await getProviderById(
      parseResult.data.id,
      localeResult.data.locale,
    );

    if (!provider) {
      return reply.code(404).send({
        error: {
          code: "NOT_FOUND",
          message: "Cleaner profile not found.",
        },
      });
    }

    return reply.status(200).send(provider);
  });

  //** IMANE's */

  app.post("/", async (request, reply) => {
    const user = await authenticatedUser(request, reply);
    if (!user) {
      return;
    }
    if (user.role !== Role.provider) {
      return reply.code(403).send({
        error: {
          code: "NOT_PROVIDER",
          message: "Only cleaner accounts can create a cleaner profile.",
        },
      });
    }
    const result = createProviderBodySchema.safeParse(request.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => {
        let field: string | null = null;
        let code = "INVALID_BODY";
        if (typeof issue.path[0] === "string") {
          field = issue.path[0];
          code = "INVALID_FIELD";
        }
        return {
          field: field,
          code: code,
          message: issue.message,
        };
      });
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Check your cleaner profile fields.",
          details: details,
        },
      });
    }
    const existingProfile = await getProviderProfileByUserId(user.id);
    if (existingProfile) {
      return reply.code(409).send({
        error: {
          code: "ALREADY_PROVIDER",
          message: "You already have a cleaner profile.",
        },
      });
    }
    const city = await getProviderCityById(result.data.cityId);
    if (!city) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Choose an existing city.",
          details: [
            {
              field: "cityId",
              code: "INVALID_FIELD",
              message: "This city does not exist.",
            },
          ],
        },
      });
    }
    try {
      const profile = await createProviderProfile(user.id, result.data);
      return reply.code(201).send({
        providerProfile: {
          id: profile.id,
          cityId: profile.cityId,
          hourlyRate: Number(profile.hourlyRate),
          bio: profile.bio,
          isAvailable: profile.isAvailable,
          ratingAvg: Number(profile.ratingAvg),
          reviewCount: profile.reviewCount,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          return reply.code(409).send({
            error: {
              code: "ALREADY_PROVIDER",
              message: "You already have a cleaner profile.",
            },
          });
        }
      }

      throw error;
    }
  });
  app.get("/me", async (request, reply) => {
    const user = await authenticatedUser(request, reply);
    if (!user) {
      return;
    }
    if (user.role !== Role.provider) {
      return reply.code(403).send({
        error: {
          code: "NOT_PROVIDER",
          message: "Only cleaner accounts can access this profile.",
        },
      });
    }
    const profile = await getProviderProfileByUserId(user.id);
    if (!profile) {
      return reply.code(403).send({
        error: {
          code: "NOT_PROVIDER",
          message: "Create your cleaner profile first.",
        },
      });
    }
    const stats = await getProviderBookingStats(profile.id);
    return reply.code(200).send({
      providerProfile: {
        id: profile.id,
        cityId: profile.cityId,
        hourlyRate: Number(profile.hourlyRate),
        bio: profile.bio,
        isAvailable: profile.isAvailable,
        ratingAvg: Number(profile.ratingAvg),
        reviewCount: profile.reviewCount,
      },
      stats: stats,
    });
  });
  app.patch("/me", async (request, reply) => {
    const user = await authenticatedUser(request, reply);
    if (!user) {
      return;
    }
    if (user.role !== Role.provider) {
      return reply.code(403).send({
        error: {
          code: "NOT_PROVIDER",
          message: "Only cleaner accounts can update this profile.",
        },
      });
    }
    const profile = await getProviderProfileByUserId(user.id);
    if (!profile) {
      return reply.code(403).send({
        error: {
          code: "NOT_PROVIDER",
          message: "Create your cleaner profile first.",
        },
      });
    }
    const result = updateProviderBodySchema.safeParse(request.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => {
        let field: string | null = null;
        let code = "INVALID_BODY";
        if (typeof issue.path[0] === "string") {
          field = issue.path[0];
          code = "INVALID_FIELD";
        }
        return {
          field: field,
          code: code,
          message: issue.message,
        };
      });
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Check your cleaner profile changes.",
          details: details,
        },
      });
    }
    if (
      result.data.cityId === undefined &&
      result.data.hourlyRate === undefined &&
      result.data.bio === undefined &&
      result.data.isAvailable === undefined
    ) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Provide at least one field to update.",
        },
      });
    }
    if (result.data.cityId !== undefined) {
      const city = await getProviderCityById(result.data.cityId);
      if (!city) {
        return reply.code(400).send({
          error: {
            code: "VALIDATION_FAILED",
            message: "Choose an existing city.",
            details: [
              {
                field: "cityId",
                code: "INVALID_FIELD",
                message: "This city does not exist.",
              },
            ],
          },
        });
      }
    }
    try {
      const updateProfile = await updateProviderProfile(user.id, result.data);
      return reply.code(200).send({
        providerProfile: {
          id: updateProfile.id,
          cityId: updateProfile.cityId,
          hourlyRate: Number(updateProfile.hourlyRate),
          bio: updateProfile.bio,
          isAvailable: updateProfile.isAvailable,
          ratingAvg: Number(updateProfile.ratingAvg),
          reviewCount: updateProfile.reviewCount,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2025") {
          return reply.code(403).send({
            error: {
              code: "NOT_PROVIDER",
              message: "Your cleaner profile no longer exists.",
            },
          });
        }
      }

      throw error;
    }
  });
};
