import { db } from "../../lib/db.ts";
import type { Prisma } from "../../generated/prisma/index.js";
import { includes } from "zod";


export class ReviewError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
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

    constructor(prisma = db) {
        this.prisma = prisma;
    }

    async createReview(input: CreateReviewInput){
        const { bookingId, userId, rating, comment} = input;

        const booking = await this.prisma.booking.findUnique({
            where: {id: bookingId},
            include : {review: true},
        });

        if (!booking) {
            throw new ReviewError("Booking not found", 404);
        }
        if (booking.customerId !== userId) {
            throw new ReviewError("Only the customer of this booking can leave a review", 403);
        }

        if (booking.status !== "completed") {
            throw new ReviewError("Reviews can only be submitted for completed bookings", 409);
        }

        if (booking.review) {
            throw new ReviewError("A review has already been submitted for this booking", 409);
        }

        return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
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
            return review;
        });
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