import { db } from "../../lib/db.ts";
import { BookingStatus } from "../../generated/prisma/index.js";
import type { CreateBookingInput, UpdateBookingStatusInput, ListBookingsQuery } from "./schema.ts";
import type { Notification } from "../../generated/prisma/client.js";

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
};

export function canTransition(from: BookingStatus, to: BookingStatus, party: Party): boolean {
    return (TRANSITIONS[from]?.[to] ?? []).includes(party);

}


export class BookingServiceError extends Error {
    readonly statusCode: number;
    readonly code: string;

    constructor(statusCode: number, code: string, message: string) {
        super(message);
        this.name = "BookingServiceError";
        this.statusCode = statusCode;
        this.code = code;
    }
}

export class BookingService {
    private readonly publishNotification: (notification: Notification) => Promise<void>;
    private readonly onPublishError: (error: unknown) => void;

    constructor(
        publishNotification: (notification: Notification) => Promise<void> = async () => { },
        onPublishError: (error: unknown) => void = () => { }
    ) {
        this.publishNotification = publishNotification;
        this.onPublishError = onPublishError;
    }

    private async deliverNotification(notification: Notification) {
        try {
            await this.publishNotification(notification);
        } catch (error) {
            // The transaction already committed; delivery must not undo success.
            this.onPublishError(error);
        }
    }

    async create(customerId: string, input: CreateBookingInput) {
        const result = await db.$transaction(async (tx) => {
            const provider = await tx.providerProfile.findUnique({
                where: { id: input.providerId },
                select: {
                    id: true,
                    userId: true,
                    cityId: true,
                    hourlyRate: true,
                    isAvailable: true,
                },
            });

            if (!provider) {
                throw new BookingServiceError(404, "PROVIDER_NOT_FOUND", "Provider not found");
            }

            if (!provider.isAvailable) {
                throw new BookingServiceError(409, "PROVIDER_UNAVAILABLE", "Provider is currently unavailable");
            }

            const totalPrice = Number(provider.hourlyRate) * input.hours;

            const booking = await tx.booking.create({
                data: {
                    customerId,
                    providerId: input.providerId,
                    cityId: provider.cityId,
                    address: input.address,
                    scheduledAt: new Date(input.scheduledAt),
                    hours: input.hours,
                    price: totalPrice,
                    notes: input.notes,
                    status: "requested",
                }
            });

            const notification = await tx.notification.create({
                data: {
                    userId: provider.userId,
                    type: "booking_requested",
                    payload: { bookingId: booking.id, customerId },
                },
            });

            return { booking, notification };
        });
        await this.deliverNotification(result.notification);
        return result.booking;
    }

    async getById(userId: string, bookingId: string) {
        const booking = await db.booking.findUnique({
            where: { id: bookingId },
            include: {
                customer: { select: { id: true, fullName: true, avatarPath: true } },
                provider: {
                    select: {
                        id: true,
                        hourlyRate: true,
                        city: true,
                        user: { select: { id: true, fullName: true, avatarPath: true } }, 
                    },
                },
                review: true,
            },
        });

        if (!booking) {
            throw new BookingServiceError(404, "NOT_FOUND", "Booking not found");
        }

        const isCustomer = booking.customerId === userId;
        const isProvider = booking.provider.user.id === userId;

        if (!isCustomer && !isProvider) {
            throw new BookingServiceError(403, "FORBIDDEN", "You are not authorized to view this booking");
        }
        const allowedActions: string[] = [];

        if (booking.status === "requested") {
            if (isProvider) allowedActions.push("accept", "decline");
            if (isCustomer) allowedActions.push("cancel");
        } else if (booking.status === "accepted") {
            if (isProvider) allowedActions.push("complete");
            allowedActions.push("cancel");
        } else if (booking.status === "completed") {
            if (isCustomer && !booking.review) allowedActions.push("review");
        }

        return {
            booking,
            as: isCustomer ? "customer" : "provider",
            allowedActions,
            review: booking.review ?? null,
        };

    }

    async updateStatus(userId: string, bookingId: string, targetstatus: BookingStatus) {
        const result = await db.$transaction(async (tx) => {
            const booking = await tx.booking.findUnique({
                where: { id: bookingId },
                include: { provider: true },
            });

            if (!booking) {
throw new BookingServiceError(404, "NOT_FOUND", "Booking not found");            }

            let party: Party | null = null;
            if (booking.customerId === userId) party = "customer";
            if (booking.provider.userId === userId) party = "provider";

            if (!party) {
throw new BookingServiceError(403, "FORBIDDEN", "You are not part of this booking");            }

            if (!canTransition(booking.status, targetstatus, party)) {
               throw new BookingServiceError(
                    409,
                    "INVALID_TRANSITION",
                    `Cannot change status from '${booking.status}' to '${targetstatus}' as ${party}`
                );
            }

            const updated = await tx.booking.update({
                where: { id: bookingId },
                data: { status: targetstatus },
            });

            const notifyUserId = party === "customer" ? booking.provider.userId : booking.customerId;
            const notification = await tx.notification.create({
                data: {
                    userId: notifyUserId,
                    type: `booking_${targetstatus}`,
                    payload: { bookingId: booking.id, actorId: userId },
                },
            });
            return { booking: updated, notification };
        });
        await this.deliverNotification(result.notification);
        return result.booking;
    }

    async list(userId: string, query: ListBookingsQuery) {
        let whereClause: any = {};

        if (query.role === "provider") {
            const providerProfile = await db.providerProfile.findUnique({
                where: { userId },
            });
            if (!providerProfile) {
                return { data: [], total: 0, page: query.page, perPage: query.perPage };
            }

            whereClause.providerId = providerProfile.id;
        } else {
            whereClause.customerId = userId;
        }

        if (query.status) {
            whereClause.status = query.status;
        }

        const page = query.page ?? 1;
        const perPage = query.perPage ?? 12;
        const skip = (page - 1) * perPage;

        const [data, total] = await Promise.all([
            db.booking.findMany({
                where: whereClause,
                include: {
                    customer: { select: { id: true, fullName: true, avatarPath: true } },
                    provider: {
                        include: { user: { select: { id: true, fullName: true, avatarPath: true } } },
                    },
                    city: true,
                    review: true,
                },
                orderBy: { scheduledAt: "desc" },
                skip,
                take: perPage,
            }),
            db.booking.count({ where: whereClause }),
        ]);

        return {
            data,
            total,
            page,
            perPage,
            totalPages: Math.ceil(total / perPage),
        };
    }
}

export const bookingService = new BookingService();

