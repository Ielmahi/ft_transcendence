import { db } from "../../lib/db";
import { BookingStatus } from "../../generated/prisma";
import type { CreateBookingInput, UpdateBookingStatusInput, ListBookingsQuery } from "./schema.ts";
import { tr } from "zod/locales";

export type Party = "customer" | "provider";

type TransitionTable = {
  [from in BookingStatus]?: {
    [to in BookingStatus]?: Party[];
  };
};

const TRANSITIONS: TransitionTable = {
    requested: {
        accepted: ["provider"],
        declined: ["provider"],
        cancelled: ["customer"],
    },
    accepted: {
    completed: ["provider"],
    cancelled: ["customer"],
    },
    declined: {},
    completed: {},
    cancelled: {},
} ;

export function canTransition(from: BookingStatus, to: BookingStatus, party: Party): boolean {
    return (TRANSITIONS[from]?.[to] ?? []).includes(party);
    
}

export class BookingService {
    async create(customerId: string, input: CreateBookingInput){
        return await db.$transaction(async (tx) => {
            const provider = await tx.providerProfile.findUnique({
                where: {id: input.providerId},
            });

            if (!provider) {
                throw { statusCode: 404, code: "NOT_FOUND", message: "Provider not found" };
            }

            if (!provider.isAvailable) {
                throw { statusCode: 400, code: "UNAVAILABLE", message: "Provider is currently unavailable" };
            }

            const totalPrice = Number(provider.hourlyRate) * input.hours;

            const booking = await tx.booking.create({
                data: {
                    customerId,
                    providerId: input.providerId,
                    cityId: input.cityId,
                    address: input.address,
                    scheduledAt: new Date(input.scheduledAt),
                    hours: input.hours,
                    price: totalPrice,
                    notes: input.notes,
                    status: "requested",
                }
            });

            await tx.notification.create({
                data: {
                    userId: provider.userId,
                    type: "booking_requested",
                    payload: { bookingId: booking.id, customerId }, 
                },
            });

            return booking;
        });
    }

    async getByID(userId : string, bookingId: string)
    {
        const booking = await db.booking.findUnique({
            where: {id: bookingId},
            include : {
                customer: { select : {id:true, fullName: true, avatarPath: true}},
                provider: {
                    include: {
                        user: { select: {id: true, fullName: true, avatarPath:true}},
                    },
                },
                city: true,
                review: true,
            },
        });

        if(!booking)
        {
            throw { statusCode: 404, code: "NOT_FOUND", message: "Booking not found" };
        }
        
        const isCustomer = booking.customerId === userId;
        const isProvider = booking.provider.userId === userId;

        if (!isCustomer && !isProvider) {
        throw { statusCode: 403, code: "FORBIDDEN", message: "You are not part of this booking" };
        }

        return booking;

    }
}

