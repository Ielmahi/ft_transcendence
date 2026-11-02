import { db } from "../../lib/db.ts";
import type { Prisma, Notification } from "../../generated/prisma/index.js";


export class ReviewError extends Error {
  statusCode: number;
  code : string;

  constructor(code: string, message: string, statusCode: number) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface CreateReviewInput{
    bookingId: string;
    userId: string;
    rating: number;
    comment?: string | null;
}

export class ReviewService {
    private prisma: typeof db;
    private publishNotification: (notification: Notification) => Promise<void>;
    private onPublishError: (error: unknown) => void;

    constructor(
        prisma = db,
        publishNotification: (notification: Notification) => Promise<void> = async () => {},
        onPublishError: (error: unknown) => void = () => {}
    ) {
        this.prisma = prisma;
        this.publishNotification = publishNotification;
        this.onPublishError = onPublishError;
    }

    async createReview(input: CreateReviewInput){
        const { bookingId, userId, rating, comment} = input;

        const booking = await this.prisma.booking.findUnique({
            where: {id: bookingId},
            include : {
                review: true,
                provider: { select: { userId: true } },
                customer: { select: { fullName: true } },
            },
        });

        if (!booking) {
            throw new ReviewError("NOT_FOUND", "Booking not found", 404);
        }
        if (booking.customerId !== userId) {
            throw new ReviewError("FORBIDDEN","Only the customer of this booking can leave a review", 403);
        }

        if (booking.status !== "completed") {
            throw new ReviewError("BOOKING_NOT_COMPLETED","Reviews can only be submitted for completed bookings", 409);
        }

        if (booking.review) {
            throw new ReviewError("REVIEW_ALREADY_EXISTS","A review has already been submitted for this booking", 409);
        }
        try{

            const result = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
                const review = await tx.review.create({
                    data: {
                        bookingId,
                        customerId: userId,
                        providerId: booking.providerId,
                        rating,
                        comment: comment?.trim() || null,
                    },
                });
    
                const aggregations = await tx.review.aggregate({
                    where: { providerId: booking.providerId},
                    _avg: {rating: true},
                    _count: {rating: true},
                });
    
                const ratingAvg = aggregations._avg.rating ?? 0;
                const reviewCount = aggregations._count.rating ?? 0;
    
                await tx.providerProfile.update({
                    where: {id: booking.providerId},
                    data:{
                        ratingAvg: Number(ratingAvg.toFixed(2)),
                        reviewCount,
                    },
                });
                const notification = await tx.notification.create({
                    data: {
                        userId: booking.provider.userId,
                        type: "review_received",
                        payload: {
                            bookingId, reviewId: review.id, rating,
                            actorId: userId, actorName: booking.customer.fullName,
                        },
                    },
                });
                return { review, notification };
            });
            try {
                await this.publishNotification(result.notification);
            } catch (error) {
                this.onPublishError(error);
            }
            return result.review;
        }
        catch (err:any) {
            if (err?.code === "P2002") {
                throw new ReviewError(
                    "REVIEW_ALREADY_EXISTS",
                    "A review has already been submitted for this booking",
                    409
                    );
                }
                throw err;
        }
    }

    async getProviderReviews(providerId: string, page = 1, limit = 10){
        const skip = (page - 1) * limit;

        const [ reviews, total] = await Promise.all([
            this.prisma.review.findMany({
                where: {providerId},
                skip,
                take:limit,
                orderBy: {createdAt: "desc"},
                include: {customer: {
                    select:{
                        id: true,
                        fullName:true,
                        avatarPath: true,
                    },
                }},
            }),
            this.prisma.review.count({
                where: { providerId},
            }),
        ]);

        return {
            reviews,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total/limit),
            },
        };   
    }
}

export const reviewService = new ReviewService();
