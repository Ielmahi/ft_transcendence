import { db } from "../../lib/db.ts";
import type { Prisma } from "../../generated/prisma/index.js";
import type { SearchProvidersQuery } from "./schema.ts";


const providerSummarySelect = {
    id: true,
    bio: true,
    hourlyRate: true,
    isAvailable: true,
    ratingAvg: true,
    reviewCount: true,
    createdAt: true,
    user: { select: { id: true, fullName: true, phone: true } },
    city: { select: { id: true, slug: true, nameFr: true, nameAr: true, nameEn: true } },
} as const;

export async function searchProviders(query: SearchProvidersQuery) {
    const {
        cityId,
        citySlug,
        minRating,
        maxHourlyRate,
        isAvailable,
        sortBy,
        page,
        limit,
    } = query;

    const where: Prisma.ProviderProfileWhereInput = {};

    if (cityId) {
        where.cityId = cityId;
    } else if (citySlug) {
        where.city = { slug: citySlug };
    }

    if (minRating !== undefined) {
        where.ratingAvg = { gte: minRating };
    }

    if (maxHourlyRate !== undefined) {
        where.hourlyRate = { lte: maxHourlyRate };
    }
    if (isAvailable !== undefined) {
        where.isAvailable = isAvailable;
    }

    const orderByMap: Record<string, Prisma.ProviderProfileOrderByWithRelationInput> = {
        price_asc: { hourlyRate: "asc" },
        price_desc: { hourlyRate: "desc" },
        reviews: { reviewCount: "desc" },
        rating: { ratingAvg: "desc" },
    };

    const orderBy = orderByMap[sortBy] ?? { ratingAvg: "desc" };
    const skip = (page - 1) * limit;

   

    const [providers, total] = await db.$transaction([
        db.providerProfile.findMany({ where, orderBy, skip, take: limit, select: providerSummarySelect }),
        db.providerProfile.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
        data: providers.map((p) => ({
            id: p.id,
            bio: p.bio,
            hourlyRate: Number(p.hourlyRate),
            isAvailable: p.isAvailable,
            ratingAvg: Number(p.ratingAvg),
            reviewCount: p.reviewCount,
            createdAt: p.createdAt,
            user: p.user,
            city: p.city,
        })),
        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPrevPage: page > 1,
        },
    };
}

export async function getProviderById(id: string) {
    const provider = await db.providerProfile.findUnique({
        where: { id },
        select: {
            id: true,
            bio: true,
            hourlyRate: true,
            isAvailable: true,
            ratingAvg: true,
            reviewCount: true,
            createdAt: true,
            user: { select: { id: true, fullName: true, phone: true } },
            city: { select: { id: true, slug: true, nameFr: true, nameAr: true, nameEn: true } },
            reviews: {
                take: 5,
                orderBy: { createdAt: "desc" },
                select: {
                    id: true,
                    rating: true,
                    comment: true,
                    createdAt: true,
                },
            },
        },
    });

    if (!provider) {
        return null;
    }

    return {
        id: provider.id,
        bio: provider.bio,
        hourlyRate: Number(provider.hourlyRate),
        isAvailable: provider.isAvailable,
        ratingAvg: Number(provider.ratingAvg),
        reviewCount: provider.reviewCount,
        createdAt: provider.createdAt,
        user: provider.user,
        city: provider.city,
        reviews: provider.reviews,
    };
}