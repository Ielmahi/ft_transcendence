import { db } from "../../lib/db.ts";
import { BookingStatus } from "../../generated/prisma/index.js";
import type { CreateBookingInput, UpdateBookingStatusInput, ListBookingsQuery } from "./schema.ts";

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

    async getById(userId : string, bookingId: string)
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

    async updateStatus(userId: string, bookingId: string, input: UpdateBookingStatusInput) {
        return await db.$transaction(async(tx) => {
            const booking = await tx.booking.findUnique({
                where: {id: bookingId},
                include: { provider : true},
            });

            if(!booking)
            {
                throw { statusCode: 404, code: "NOT_FOUND", message: "Booking not found" };
            }

            let party: Party | null = null;
            if(booking.customerId === userId) party = "customer";
            if(booking.provider.userId === userId) party = "provider";

            if (!party) {
                throw { statusCode: 403, code: "FORBIDDEN", message: "You are not part of this booking" };
            }

            if(!canTransition(booking.status, input.status, party)){
                throw {
                    statusCode: 409,
                    code: "INVALID_TRANSITION",
                    message: `Cannot change status from '${booking.status}' to '${input.status}' as ${party}`,
                    };
            }

            const updated = await tx.booking.update({
                where: {id: bookingId},
                data: {status: input.status},
            });

            const notifyUserId = party === "customer" ? booking.provider.userId: booking.customerId;
            await tx.notification.create({
                data: {
                    userId: notifyUserId,
                    type: `booking_${input.status}`,
                    payload: {bookingId: booking.id, actorId: userId},
                },
            });
            return updated;
        });
    }

    async list(userId: string, query: ListBookingsQuery){
        let whereClause : any = {};

        if(query.role === "provider")
        {
            const providerProfile = await db.providerProfile.findUnique({
                where: {userId},
            });
            if (!providerProfile) {
                return { data: [], total: 0, page: query.page, perPage: query.perPage };
            }
            
            whereClause.providerId = providerProfile.id;
        } else {
            whereClause.customerId = userId;
        }

        if(query.status)
        {
            whereClause.status = query.status;
        }

        const page = query.page ?? 1;
        const perPage = query.perPage ?? 12;
        const skip = (page - 1) * perPage;

        const [data, total] = await Promise.all([
            db.booking.findMany({
                where: whereClause,
                include: {
                    customer: { select : {id:true, fullName: true, avatarPath:true}},
                    provider: {
                        include: { user: {select: {id: true, fullName: true, avatarPath: true}}},
                    },
                    city: true,
                    review: true,
                },
                orderBy: {scheduledAt: "desc"},
                skip,
                take: perPage,
            }),
            db.booking.count({where: whereClause}),
        ]);

        return{
            data,
            total,
            page,
            perPage,
            totalPages: Math.ceil(total / perPage),
        };
    }
}

export const bookingService = new BookingService();

