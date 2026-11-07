import { api } from "./client";
import { ApiError, type ErrorDetail } from "./errors";

export type CleanerSummary = {
  id: string;
  userId?: string;
  fullName: string;
  avatarUrl?: string | null;
  city: string;
  hourlyRate: number;
  ratingAvg: number;
  reviewCount: number;
  bio?: string | null;
  isAvailable: boolean;
};

export type ProviderSort = "rating" | "price_asc" | "price_desc";

export type ProviderFilters = {
  city?: string;
  maxRate?: number;
  minRating?: number;
  available?: boolean;
  sort: ProviderSort;
  page: number;
  perPage: number;
};

export type Page<T> = {
  data: T[];
  page: number;
  perPage: number;
  total: number;
};

export type City = {
  id: string;
  slug: string;
  name: string;
};

export type MyProviderProfile = {
  id: string;
  cityId: string;
  hourlyRate: number;
  bio: string | null;
  isAvailable: boolean;
  ratingAvg: number;
  reviewCount: number;
};

export type NewProviderProfile = {
  cityId: string;
  hourlyRate: number;
  bio: string | null;
};

export type ProviderPatch = Partial<NewProviderProfile & { isAvailable: boolean }>;

export const RATE_MIN = 20;
export const RATE_MAX = 500;
export const BIO_MAX = 500;

export type ProviderProfile = CleanerSummary & {
  memberSince: string;
};

export type Review = {
  id: string;
  rating: number;
  comment: string | null;
  author: { fullName: string; avatarUrl: string | null };
  createdAt: string;
};

type Locale = "fr" | "ar" | "en";

export type ServerCity = { id: string; slug: string; nameFr: string; nameAr: string; nameEn: string };

export function cityLabel(city: ServerCity, locale: Locale): string {
  return locale === "ar" ? city.nameAr : locale === "en" ? city.nameEn : city.nameFr;
}

export async function listCities(locale: Locale): Promise<City[]> {
  const { data } = await api.get<{ data: ServerCity[] }>("/cities", { auth: false });
  return data
    .map((city) => ({ id: city.id, slug: city.slug, name: cityLabel(city, locale) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}

type ServerSummary = {
  id: string;
  bio: string | null;
  hourlyRate: number | string;
  isAvailable: boolean;
  ratingAvg: number | string;
  reviewCount: number;
  user: { id: string; fullName: string; avatarUrl: string | null };
  city: ServerCity;
};

export async function searchProviders(filters: ProviderFilters, locale: Locale): Promise<Page<CleanerSummary>> {
  const query = new URLSearchParams({
    sortBy: filters.sort,
    page: String(filters.page),
    limit: String(Math.min(filters.perPage, 50)),
  });
  if (filters.city) query.set("citySlug", filters.city);
  if (filters.maxRate !== undefined) query.set("maxHourlyRate", String(filters.maxRate));
  if (filters.minRating !== undefined) query.set("minRating", String(filters.minRating));
  if (filters.available) query.set("isAvailable", "true");

  const result = await api.get<{ data: ServerSummary[]; pagination: { page: number; limit: number; total: number } }>(
    `/providers?${query}`,
    { auth: false },
  );
  return {
    data: result.data.map((cleaner) => ({
      id: cleaner.id,
      userId: cleaner.user.id,
      fullName: cleaner.user.fullName,
      avatarUrl: cleaner.user.avatarUrl ?? null,
      city: cityLabel(cleaner.city, locale),
      hourlyRate: Number(cleaner.hourlyRate),
      ratingAvg: Number(cleaner.ratingAvg),
      reviewCount: cleaner.reviewCount,
      bio: cleaner.bio,
      isAvailable: cleaner.isAvailable,
    })),
    page: result.pagination.page,
    perPage: result.pagination.limit,
    total: result.pagination.total,
  };
}

export async function getProvider(id: string, locale: Locale): Promise<ProviderProfile> {
  try {
    const cleaner = await api.get<
      Omit<ProviderProfile, "hourlyRate" | "ratingAvg"> & { hourlyRate: number | string; ratingAvg: number | string }
    >(`/providers/${encodeURIComponent(id)}?locale=${locale}`, { auth: false });
    return { ...cleaner, hourlyRate: Number(cleaner.hourlyRate), ratingAvg: Number(cleaner.ratingAvg) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) throw new ApiError(404, "NOT_FOUND", "Provider not found");
    throw error;
  }
}

export async function listReviews(id: string, page: number, perPage: number): Promise<Page<Review>> {
  type ServerReview = {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    customer: { fullName: string; avatarPath: string | null };
  };
  const result = await api.get<{ reviews: ServerReview[]; pagination: { page: number; limit: number; total: number } }>(
    `/providers/${encodeURIComponent(id)}/reviews?page=${page}&limit=${Math.min(perPage, 50)}`,
    { auth: false },
  );
  return {
    data: result.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      author: { fullName: review.customer.fullName, avatarUrl: review.customer.avatarPath },
      createdAt: review.createdAt,
    })),
    page: result.pagination.page,
    perPage: result.pagination.limit,
    total: result.pagination.total,
  };
}

function withProfileCodes(error: unknown): unknown {
  if (!(error instanceof ApiError) || error.code !== "VALIDATION_FAILED") return error;
  const rules: Record<string, Pick<ErrorDetail, "code" | "params">> = {
    cityId: { code: "CITY_INVALID" },
    hourlyRate: { code: "RATE_OUT_OF_RANGE", params: { min: RATE_MIN, max: RATE_MAX } },
    bio: { code: "TOO_LONG", params: { max: BIO_MAX } },
  };
  const details = error.details.map((detail) =>
    detail.code === "INVALID_FIELD" && rules[detail.field] ? { ...detail, ...rules[detail.field] } : detail,
  );
  return new ApiError(error.status, error.code, error.message, details);
}

export async function createMyProvider(input: NewProviderProfile): Promise<{ providerProfile: MyProviderProfile }> {
  try {
    return await api.post<{ providerProfile: MyProviderProfile }>("/providers", {
      cityId: input.cityId,
      hourlyRate: input.hourlyRate,
      bio: input.bio?.trim() || null,
    });
  } catch (error) {
    throw withProfileCodes(error);
  }
}

export async function getMyProvider(): Promise<{ providerProfile: MyProviderProfile }> {
  const { providerProfile } = await api.get<{ providerProfile: MyProviderProfile }>("/providers/me");
  return { providerProfile };
}

export async function updateMyProvider(patch: ProviderPatch): Promise<{ providerProfile: MyProviderProfile }> {
  try {
    return await api.patch<{ providerProfile: MyProviderProfile }>("/providers/me", patch);
  } catch (error) {
    throw withProfileCodes(error);
  }
}
