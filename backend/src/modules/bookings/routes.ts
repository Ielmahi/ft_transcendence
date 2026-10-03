import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { BookingService } from "./service";
import { CreateBookingSchema, UpdateBookingStatusSchema,ListBookingsQuerySchema,
    type CreateBookingInput, type UpdateBookingStatusInput, type ListBookingsQuery,
 } from "./schema";

 interface BookingParams {
    id: string;
 }

 