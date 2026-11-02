import { z } from "zod";
import { BookingStatus } from "../../generated/prisma/index.js";

// Validation for creating a new cleaning booking
export const CreateBookingSchema = z.object({
  providerId: z.string().uuid(),
  address: z.string().min(5).max(255),
  scheduledAt: z.string().datetime().refine((val) => new Date(val).getTime() > Date.now(), {
      message: "Scheduled date must be in the future",
      params: { code: "DATE_IN_PAST" },
    }),
  hours: z.number().int().min(1).max(8, { message: "Hours cannot exceed 8" }),
  notes: z.string().max(1000).optional(),
});

export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

// Allowed transitions for updating status
export const UpdateBookingStatusSchema = z.object({
  status: z.nativeEnum(BookingStatus).refine((s) => s !== "requested", {
    message: "Cannot transition status back to 'requested'",
  }),
});

export type UpdateBookingStatusInput = z.infer<typeof UpdateBookingStatusSchema>;

export const BookingParamsSchema = z.object({
  id: z.string().uuid(),
});

export const ListBookingsQuerySchema = z.object({
  role: z.enum(["customer", "provider"]).default("customer"),
  status: z.nativeEnum(BookingStatus).optional(),
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().positive().max(50).default(12),
});

export type ListBookingsQuery = z.infer<typeof ListBookingsQuerySchema>;