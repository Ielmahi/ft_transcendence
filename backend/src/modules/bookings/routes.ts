import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { CreateBookingSchema, UpdateBookingStatusSchema,ListBookingsQuerySchema,
    type CreateBookingInput, type UpdateBookingStatusInput, type ListBookingsQuery,
    BookingParamsSchema,
 } from "./schema.ts";
import { bookingService as defaultBookingService, type BookingService } from "./service.ts";

 interface BookingParams {
    id: string;
 }

 declare module "fastify" {
  interface FastifyInstance {
    authenticate: (
      request: FastifyRequest,
      reply: FastifyReply
    ) => Promise<void>;
  }

  interface FastifyRequest {
    user: {
      id: string;
      role?: string;
      email?: string;
    };
  }
}

export async function bookingRoutes(app: FastifyInstance, options: { service?: BookingService } = {}) {
      const bookingService = options.service ?? defaultBookingService;
      const authHook =
      typeof app.authenticate === "function"
         ? app.authenticate
         : async (req: FastifyRequest, reply: FastifyReply) => {
            const devUserId = req.headers["x-user-id"] as string;
            if (devUserId) {
               req.user = { id: devUserId };
               return;
            }
            return reply.status(401).send({
               code: "UNAUTHORIZED",
               message: "Missing authentication token or x-user-id header",
            });
         };

      app.addHook("preHandler", authHook);

      app.post("/",
         async (req:FastifyRequest<{Body: CreateBookingInput}>, reply: FastifyReply) => {
            const body = CreateBookingSchema.parse(req.body);
            const booking = await bookingService.create(req.user.id, body);
            return reply.status(201).send(booking);
         }
      );

      app.get("/",
         async (req: FastifyRequest<{Querystring: ListBookingsQuery}>, reply:FastifyReply) => {
            const query = ListBookingsQuerySchema.parse(req.query);
            const result = await bookingService.list(req.user.id, query);
            return reply.status(200).send(result);

         }
      );

      app.get("/:id",
         async (req: FastifyRequest<{Params: BookingParams}>, reply: FastifyReply) => {
            const {id} = BookingParamsSchema.parse(req.params);
            const booking = await bookingService.getById(req.user.id, id);
            return reply.status(200).send(booking);
         }
      );

      app.post(
         "/:id/accept",
         async (req: FastifyRequest<{ Params: BookingParams}>,reply: FastifyReply) => {
            const { id } = BookingParamsSchema.parse(req.params);
            const updated = await bookingService.updateStatus(req.user.id, id, "accepted");
            return reply.status(200).send(updated);
         }
      );

        app.post(
         "/:id/decline",
         async (req: FastifyRequest<{ Params: BookingParams}>,reply: FastifyReply) => {
            const { id } = BookingParamsSchema.parse(req.params);
            const updated = await bookingService.updateStatus(req.user.id, id, "declined");
            return reply.status(200).send(updated);
         }
      );

        app.post(
         "/:id/cancel",
         async (req: FastifyRequest<{ Params: BookingParams}>,reply: FastifyReply) => {
            const { id } = BookingParamsSchema.parse(req.params);
            const updated = await bookingService.updateStatus(req.user.id, id, "cancelled");
            return reply.status(200).send(updated);
         }
      );

        app.post(
         "/:id/complete",
         async (req: FastifyRequest<{ Params: BookingParams}>,reply: FastifyReply) => {
            const { id } = BookingParamsSchema.parse(req.params);
            const updated = await bookingService.updateStatus(req.user.id, id, "completed");
            return reply.status(200).send(updated);
         }
      );

 }
