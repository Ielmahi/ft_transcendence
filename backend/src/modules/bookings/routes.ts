import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import {
   CreateBookingSchema, UpdateBookingStatusSchema, ListBookingsQuerySchema,
   type CreateBookingInput, type UpdateBookingStatusInput, type ListBookingsQuery,
   BookingParamsSchema,
} from "./schema.ts";
import { bookingService as defaultBookingService, type BookingService } from "./service.ts";
import { authenticatedUser, type AuthenticatedUser } from "../../lib/auth/authenticate.ts";
import { ZodError} from "zod";
import { BookingServiceError } from "./service.ts";

interface BookingParams {
   id: string;
}

declare module "fastify" {
   interface FastifyRequest {
      user: AuthenticatedUser;
   }
}


export async function requireAuth(req: FastifyRequest, reply: FastifyReply): Promise<void> {
   const user = await authenticatedUser(req, reply);
   if (!user) {
      return ;
   };
   req.user = user;
}

export async function bookingRoutes(app: FastifyInstance, options: { service?: BookingService } = {}) {
   const bookingService = options.service ?? defaultBookingService;

   app.setErrorHandler((error, request, reply) => {
      if (error instanceof ZodError) {
         return reply.status(400).send({
            error: {
               code: "VALIDATION_FAILED",
               message: error.issues[0]?.message ?? "Validation failed",
               details: error.issues.map((issue) => ({
                  field: issue.path.join("."),
                  code: (issue as any).params?.code || issue.code.toUpperCase(),
                  message: issue.message,
               })),
            },
         });
      }

      if (error instanceof BookingServiceError) {
         return reply.status(error.statusCode).send({
            error: {
               code: error.code,
               message: error.message,
            },
         });
      }

      request.log.error({ err: error }, "Unhandled booking error");
      return reply.status(500).send({
         error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected server error occurred",
         },
      });
   });
   app.addHook("preHandler", requireAuth);

   app.post("/",
      async (req: FastifyRequest<{ Body: CreateBookingInput }>, reply: FastifyReply) => {
         if (req.user.role === "provider") {
            return reply.status(403).send({
               error: {
                  code: "FORBIDDEN",
                  message: "Providers cannot create bookings",
               },
            });
         }
         const body = CreateBookingSchema.parse(req.body);
         const booking = await bookingService.create(req.user.id, body);
         return reply.status(201).send(booking);
      }
   );

   app.get("/",
      async (req: FastifyRequest<{ Querystring: ListBookingsQuery }>, reply: FastifyReply) => {
         const query = ListBookingsQuerySchema.parse(req.query);
         const result = await bookingService.list(req.user.id, query);
         return reply.status(200).send(result);

      }
   );

   app.get("/:id",
      async (req: FastifyRequest<{ Params: BookingParams }>, reply: FastifyReply) => {
         const { id } = BookingParamsSchema.parse(req.params);
         const booking = await bookingService.getById(req.user.id, id);
         return reply.status(200).send(booking);
      }
   );

   app.post(
      "/:id/accept",
      async (req: FastifyRequest<{ Params: BookingParams }>, reply: FastifyReply) => {
         const { id } = BookingParamsSchema.parse(req.params);
         const updated = await bookingService.updateStatus(req.user.id, id, "accepted");
         return reply.status(200).send(updated);
      }
   );

   app.post(
      "/:id/decline",
      async (req: FastifyRequest<{ Params: BookingParams }>, reply: FastifyReply) => {
         const { id } = BookingParamsSchema.parse(req.params);
         const updated = await bookingService.updateStatus(req.user.id, id, "declined");
         return reply.status(200).send(updated);
      }
   );

   app.post(
      "/:id/cancel",
      async (req: FastifyRequest<{ Params: BookingParams }>, reply: FastifyReply) => {
         const { id } = BookingParamsSchema.parse(req.params);
         const updated = await bookingService.updateStatus(req.user.id, id, "cancelled");
         return reply.status(200).send(updated);
      }
   );

   app.post(
      "/:id/complete",
      async (req: FastifyRequest<{ Params: BookingParams }>, reply: FastifyReply) => {
         const { id } = BookingParamsSchema.parse(req.params);
         const updated = await bookingService.updateStatus(req.user.id, id, "completed");
         return reply.status(200).send(updated);
      }
   );

}
