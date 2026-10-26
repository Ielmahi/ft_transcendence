import { z } from "zod"
import type { FastifyPluginAsync } from "fastify";
import { reviewService as defaultReviewService, ReviewError, type ReviewService } from "./service.ts";
import { authenticatedUser } from "../../lib/auth/authenticate.ts";


const createReviewSchema = z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional().nullable(),
});

const getReviewQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
});


const idParamSchema = z.object({
    id: z.string().uuid({ message: "Invalid UUID" }),
});


export const reviewRoutes: FastifyPluginAsync<{ service?: ReviewService }> = async (app, options) => {
    const reviewService = options.service ?? defaultReviewService;
    app.post<{ Params: { id: string } }>(
        "/bookings/:id/review",
        async (req, reply) => {
            const user = await authenticatedUser(req, reply);
            if (!user) return;
            const userId = user.id;

            const paramResult = idParamSchema.safeParse(req.params);
            if (!paramResult.success) {
                return reply.status(400).send({
                    error: {
                        code: "VALIDATION_FAILED",
                        message: "Invalid booking ID format",
                        details: paramResult.error.issues.map((issue) => ({
                            field: issue.path.join("."),
                            code: issue.code,
                            message: issue.message,
                        })),
                    },
                });
            }
            const bodyResult = createReviewSchema.safeParse(req.body);
            if (!bodyResult.success) {
                return reply.status(400).send({
                    error: {
                        code: "VALIDATION_FAILED",
                        message: "Invalid request payload",
                        details: bodyResult.error.issues.map((issue) => ({
                            field: issue.path.join("."),
                            code: issue.code,
                            message: issue.message,
                        })),
                    },
                });
            }

            try {
                const review = await reviewService.createReview({
                    bookingId: paramResult.data.id,
                    userId,
                    rating: bodyResult.data.rating,
                    comment: bodyResult.data.comment,
                });

                return reply.status(201).send(review);
            } catch (err) {
                if (err instanceof ReviewError) {
                    return reply.status(err.statusCode).send({
                        error: {
                            code: err.code,
                            message: err.message,
                        },
                    });
                }
                req.log.error(err);
                return reply.status(500).send({
                    error: {
                        code: "INTERNAL_SERVER_ERROR",
                        message: "An unexpected error occurred.",
                    },
                });
            }
        }
    );

    app.get<{ Params: { id: string } }>("/providers/:id/reviews",
        async (req, reply) => {
            const paramResult = idParamSchema.safeParse(req.params);
            if (!paramResult.success) {
                return reply.status(400).send({
                    error: {
                        code: "VALIDATION_FAILED",
                        message: "Invalid provider ID format",
                        details: paramResult.error.issues.map((issue) => ({
                            field: issue.path.join("."),
                            code: issue.code,
                            message: issue.message,
                        })),
                    },
                });
            }
            const queryResult = getReviewQuerySchema.safeParse(req.query);
            if (!queryResult.success) {
                return reply.status(400).send({
                    error: {
                        code: "VALIDATION_FAILED",
                        message: "Invalid query parameters",
                        details: queryResult.error.issues.map((issue) => ({
                            field: issue.path.join("."),
                            code: issue.code,
                            message: issue.message,
                        })),
                    },
                });
            }
            try {

                const { page, limit } = queryResult.data;
                const result = await reviewService.getProviderReviews(paramResult.data.id, page, limit);

                return reply.status(200).send(result);
            } catch (err) {
                req.log.error(err);
                return reply.status(500).send({
                    error: {
                        code: "INTERNAL_SERVER_ERROR",
                        message: "An unexpected error occurred.",
                    },
                });
            }
        }
    );


}
