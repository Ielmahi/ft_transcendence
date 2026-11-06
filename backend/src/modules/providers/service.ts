import { db } from "../../lib/db.ts";
import type { Prisma } from "../../generated/prisma/index.js";
import type {
  SearchProvidersQuery,
  createProviderBody,
  UpdateProviderBody,
} from "./schema.ts";
import { BookingStatus, Locale } from "../../generated/prisma/index.js";

const providerSummarySelect = {
  id: true,
  bio: true,
  hourlyRate: true,
  isAvailable: true,
  ratingAvg: true,
  reviewCount: true,
  createdAt: true,
  user: { select: { id: true, fullName: true ,avatarPath: true} },
  city: {
    select: { id: true, slug: true, nameFr: true, nameAr: true, nameEn: true },
  },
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

  const orderByMap: Record<
    string,
    Prisma.ProviderProfileOrderByWithRelationInput
  > = {
    price_asc: { hourlyRate: "asc" },
    price_desc: { hourlyRate: "desc" },
    reviews: { reviewCount: "desc" },
    rating: { ratingAvg: "desc" },
  };

  const orderBy = orderByMap[sortBy] ?? { ratingAvg: "desc" };
  const skip = (page - 1) * limit;

  const [providers, total] = await db.$transaction([
    db.providerProfile.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      select: providerSummarySelect,
    }),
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
      user: {
        id: p.user.id,
        fullName: p.user.fullName,
        avatarUrl: p.user.avatarPath, 
      },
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

export async function getProviderById(id: string, locale: Locale = Locale.fr) {
  const provider = await db.providerProfile.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      bio: true,
      hourlyRate: true,
      isAvailable: true,
      ratingAvg: true,
      reviewCount: true,
      createdAt: true,
      user: { select: { fullName: true, avatarPath: true } },
      city: {
        select: {
          id: true,
          slug: true,
          nameFr: true,
          nameAr: true,
          nameEn: true,
        },
      },
      
    },
  });

  if (!provider) {
    return null;
  }
  let cityName = provider.city.nameFr;

  if (locale === Locale.ar) {
    cityName = provider.city.nameAr;
  } else if (locale === Locale.en) {
    cityName = provider.city.nameEn;
  }
  return {
    id: provider.id,
    userId: provider.userId,
    fullName: provider.user.fullName,
    avatarUrl: provider.user.avatarPath,
    city: cityName,
    bio: provider.bio,
    hourlyRate: Number(provider.hourlyRate),
    isAvailable: provider.isAvailable,
    ratingAvg: Number(provider.ratingAvg),
    reviewCount: provider.reviewCount,
    memberSince: provider.createdAt.toISOString(),
  };
}
//**IMANE's */
export async function getProviderProfileByUserId(userId: string) {
  return db.providerProfile.findUnique({
    where: {
      userId: userId,
    },
  });
}
export async function getProviderCityById(cityId: string) {
  return db.city.findUnique({
    where: {
      id: cityId,
    },
    select: {
      id: true,
    },
  });
}
export async function createProviderProfile(
  userId: string,
  body: createProviderBody,
) {
  return db.providerProfile.create({
    data: {
      userId: userId,
      cityId: body.cityId,
      hourlyRate: body.hourlyRate,
      bio: body.bio,
    },
    select: {
      id: true,
      cityId: true,
      hourlyRate: true,
      bio: true,
      isAvailable: true,
      ratingAvg: true,
      reviewCount: true,
    },
  });
}
export async function getProviderBookingStats(providerId: string) {
  const [requested, accepted, completed] = await db.$transaction([
    db.booking.count({
      where: {
        providerId: providerId,
        status: BookingStatus.requested,
      },
    }),
    db.booking.count({
      where: {
        providerId: providerId,
        status: BookingStatus.accepted,
      },
    }),
    db.booking.count({
      where: {
        providerId: providerId,
        status: BookingStatus.completed,
      },
    }),
  ]);
  return {
    requested: requested,
    accepted: accepted,
    completed: completed,
  };
}

export async function updateProviderProfile(
  userId: string,
  body: UpdateProviderBody,
) {
  return db.providerProfile.update({
    where: {
      userId: userId,
    },
    data: {
      cityId: body.cityId,
      hourlyRate: body.hourlyRate,
      bio: body.bio,
      isAvailable: body.isAvailable,
    },
    select: {
      id: true,
      cityId: true,
      hourlyRate: true,
      bio: true,
      isAvailable: true,
      ratingAvg: true,
      reviewCount: true,
    },
  });
}
