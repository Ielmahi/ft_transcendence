import { api } from "./client";
import { ApiError, type ErrorDetail } from "./errors";

/* The cleaners API, as the screens see it: cities, search, a cleaner's public
   profile and reviews (Oumaima's routes), and my own cleaner profile (Iman's).
   The server's shapes are mapped to the ones below. */

/* One cleaner as the search endpoint returns it. */
export type CleanerSummary = {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  city: string; // the name, in the caller's language
  hourlyRate: number;
  ratingAvg: number;
  reviewCount: number;
  bio?: string | null;
  isAvailable: boolean;
};

export type ProviderSort = "rating" | "price_asc" | "price_desc";

export type ProviderFilters = {
  city?: string; // a city slug, e.g. "casablanca"
  maxRate?: number;
  minRating?: number;
  available?: boolean;
  sort: ProviderSort;
  page: number;
  perPage: number;
};

/* The list shape every paginated endpoint returns. */
export type Page<T> = {
  data: T[];
  page: number;
  perPage: number;
  total: number;
};

export type City = {
  id: string; // what POST/PATCH send as cityId
  slug: string; // what the search URL uses: ?city=casablanca
  name: string; // in the caller's language
};

/* My own cleaner profile, as GET /providers/me returns it: the raw values a
   form edits (cityId, not the city's name). */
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

/* The rules of a cleaner profile, shared by onboarding and Settings. */
export const RATE_MIN = 20;
export const RATE_MAX = 500;
export const BIO_MAX = 500;

/* One cleaner's public profile: GET /providers/:id */
export type ProviderProfile = CleanerSummary & {
  memberSince: string; // ISO date
};

/* One review: GET /providers/:id/reviews */
export type Review = {
  id: string;
  rating: number;
  comment: string | null;
  author: { fullName: string; avatarUrl: string | null };
  createdAt: string; // ISO date
};

type Locale = "fr" | "ar" | "en";

/* ---------------- cities and cleaners (Oumaima) ---------------- */

export type ServerCity = { id: string; slug: string; nameFr: string; nameAr: string; nameEn: string };

export function cityLabel(city: ServerCity, locale: Locale): string {
  return locale === "ar" ? city.nameAr : locale === "en" ? city.nameEn : city.nameFr;
}

/* GET /api/v1/cities — 200 { data: City[] } with the three names. Sorted by
   name in the caller's language for the pickers. */
export async function listCities(locale: Locale): Promise<City[]> {
  const { data } = await api.get<{ data: ServerCity[] }>("/cities", { auth: false });
  return data
    .map((city) => ({ id: city.id, slug: city.slug, name: cityLabel(city, locale) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}

/* One cleaner as the search sends it. user.phone is sent too, which a
   public search must not (asked to Oumaima): it is never read here. */
type ServerSummary = {
  id: string;
  bio: string | null;
  hourlyRate: number | string;
  isAvailable: boolean;
  ratingAvg: number | string;
  reviewCount: number;
  user: { id: string; fullName: string; avatarPath?: string | null };
  city: ServerCity;
};

/* GET /api/v1/providers?citySlug=&maxHourlyRate=&minRating=&isAvailable=&sortBy=&page=&limit=
   200 { data, pagination: { page, limit, total, … } }. Our filter names
   are translated to the server's. */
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
      fullName: cleaner.user.fullName,
      avatarUrl: cleaner.user.avatarPath ?? null,
      city: cityLabel(cleaner.city, locale),
      /* Prisma sends decimals as strings: numbers for the screens. */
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

/* GET /api/v1/providers/:id?locale= — 200 the profile, the city already in
   the asked language · 404. An id that isn't a UUID answers 400: for the
   page it is simply "not found" too. */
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

/* GET /api/v1/providers/:id/reviews?page=&limit= — newest first.
   200 { reviews: [{ id, rating, comment, createdAt, customer }], pagination } */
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

/* ---------------- my own cleaner profile (Iman) ---------------- */

/* The server's validation details all say INVALID_FIELD: the field tells us
   which rule failed, so the form shows the message for that rule. */
function withProfileCodes(error: unknown): unknown {
  if (!(error instanceof ApiError) || error.code !== "VALIDATION_FAILED") return error;
  const rules: Record<string, Pick<ErrorDetail, "code" | "params">> = {
    cityId: { code: "REQUIRED" },
    hourlyRate: { code: "RATE_OUT_OF_RANGE", params: { min: RATE_MIN, max: RATE_MAX } },
    bio: { code: "TOO_LONG", params: { max: BIO_MAX } },
  };
  const details = error.details.map((detail) =>
    detail.code === "INVALID_FIELD" && rules[detail.field] ? { ...detail, ...rules[detail.field] } : detail,
  );
  return new ApiError(error.status, error.code, error.message, details);
}

/* POST /api/v1/providers — 201 { providerProfile } · 400 VALIDATION_FAILED
   · 403 NOT_PROVIDER (a client account) · 409 ALREADY_PROVIDER */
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

/* GET /api/v1/providers/me — 200 { providerProfile, stats }
   · 403 NOT_PROVIDER: no cleaner profile yet, the app sends to onboarding. */
export async function getMyProvider(): Promise<{ providerProfile: MyProviderProfile }> {
  const { providerProfile } = await api.get<{ providerProfile: MyProviderProfile }>("/providers/me");
  return { providerProfile };
}

/* PATCH /api/v1/providers/me — body { cityId?, hourlyRate?, bio?, isAvailable? }
   200 { providerProfile } · 400 VALIDATION_FAILED · 403 NOT_PROVIDER */
export async function updateMyProvider(patch: ProviderPatch): Promise<{ providerProfile: MyProviderProfile }> {
  try {
    return await api.patch<{ providerProfile: MyProviderProfile }>("/providers/me", patch);
  } catch (error) {
    throw withProfileCodes(error);
  }
}
