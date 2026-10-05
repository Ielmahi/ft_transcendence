import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { BookingService } from "./service.ts";
import { CreateBookingSchema, UpdateBookingStatusSchema,ListBookingsQuerySchema,
    type CreateBookingInput, type UpdateBookingStatusInput, type ListBookingsQuery,
    BookingParamsSchema,
 } from "./schema.ts";
import { bookingService } from "./service.ts";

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

export async function bookingRoutes(app: FastifyInstance) {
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

      app.patch(
         "/:id/status",
         async (
            req: FastifyRequest<{ Params: BookingParams; Body: UpdateBookingStatusInput }>,
            reply: FastifyReply
         ) => {
            const { id } = BookingParamsSchema.parse(req.params);
            const body = UpdateBookingStatusSchema.parse(req.body);
            const updated = await bookingService.updateStatus(req.user.id, id, body);
            return reply.status(200).send(updated);
         }
      );

 }