import { fakeUserById, fakeUserFromToken } from "./auth";
import { api } from "./client";
import { USE_FAKE_API } from "./config";
import { ApiError, type ErrorDetail } from "./errors";
import { readReviews, type StoredReview } from "./reviewStore";
import { getAccessToken } from "./token";

/* The cleaners API, as the screens see it: cities, search, a cleaner's public
   profile and reviews (Oumaima's routes), and my own cleaner profile (Iman's).
   Real routes, or the in-browser fake when VITE_USE_FAKE_API=true (see
   config.ts). The server's shapes are mapped to the ones below, so the
   screens never change. */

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

/* ---------------- fake data, removed once the API exists ---------------- */

const FAKE_CITIES: Record<string, Record<Locale, string>> = {
  casablanca: { fr: "Casablanca", ar: "الدار البيضاء", en: "Casablanca" },
  rabat: { fr: "Rabat", ar: "الرباط", en: "Rabat" },
  marrakech: { fr: "Marrakech", ar: "مراكش", en: "Marrakech" },
  tanger: { fr: "Tanger", ar: "طنجة", en: "Tangier" },
  fes: { fr: "Fès", ar: "فاس", en: "Fez" },
  agadir: { fr: "Agadir", ar: "أكادير", en: "Agadir" },
};

type FakeCleaner = Omit<CleanerSummary, "city"> & { citySlug: string; memberSince?: string };

const FAKE_CLEANERS: FakeCleaner[] = [
  ["Fatima Zahra", "casablanca", 60, 4.9, 124, "Ménage complet, repassage et vitres. Travail soigné et ponctuel."],
  ["Khadija Amrani", "casablanca", 55, 4.8, 96, "Repassage et rangement. Discrète, rapide et organisée."],
  ["Youssef Alami", "casablanca", 65, 4.9, 210, "Vitres, grand ménage et nettoyage après travaux."],
  ["Salma Bennani", "casablanca", 50, 4.6, 38, "Travail soigné, ponctuelle, produits écologiques."],
  ["Nadia El Fassi", "casablanca", 70, 4.7, 61, "Grand ménage de printemps, cuisines et salles de bain."],
  ["Hicham Tazi", "casablanca", 45, 4.2, 17, "Ménage régulier, appartements et bureaux."],
  ["Imane Berrada", "casablanca", 58, 4.5, 44, "Ménage et repassage, disponible le week-end."],
  ["Rachid Ouazzani", "casablanca", 62, 3.9, 9, "Nettoyage après déménagement."],
  ["Amal Idrissi", "rabat", 70, 4.8, 61, "Grand ménage, après travaux, vitres en hauteur."],
  ["Soukaina Lahlou", "rabat", 52, 4.6, 33, "Ménage régulier, très organisée."],
  ["Omar Benjelloun", "rabat", 48, 4.1, 12, "Nettoyage de bureaux et d'appartements."],
  ["Laila Chraibi", "rabat", 66, 4.9, 88, "Repassage impeccable, ménage complet."],
  ["Meryem Kettani", "rabat", 55, 4.4, 21, "Ménage et rangement, produits fournis."],
  ["Karim Sefrioui", "marrakech", 50, 4.7, 54, "Riads et appartements, ménage complet."],
  ["Houda Alaoui", "marrakech", 58, 4.8, 72, "Ménage soigné, repassage, vitres."],
  ["Zineb Mansouri", "marrakech", 45, 4.3, 15, "Ménage régulier, disponible en soirée."],
  ["Mehdi Squalli", "marrakech", 63, 4.5, 29, "Grand ménage et nettoyage de terrasses."],
  ["Asmae Filali", "tanger", 54, 4.6, 26, "Ménage complet, ponctuelle et discrète."],
  ["Yassine Bennis", "tanger", 47, 4.0, 8, "Ménage d'appartements."],
  ["Ghita Lamrani", "fes", 50, 4.7, 31, "Ménage et repassage, maisons traditionnelles."],
].map(([fullName, citySlug, hourlyRate, ratingAvg, reviewCount, bio], index) => ({
  id: String(index + 1),
  fullName: fullName as string,
  citySlug: citySlug as string,
  hourlyRate: hourlyRate as number,
  ratingAvg: ratingAvg as number,
  reviewCount: reviewCount as number,
  bio: bio as string,
  avatarUrl: null,
  /* A few unavailable cleaners, so the "available only" filter does something. */
  isAvailable: index % 6 !== 5,
}));

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* A real city id is a uuid; the fake one is built from the slug. */
function cityId(slug: string): string {
  return `city-${slug}`;
}

function slugFromCityId(id: string): string | undefined {
  const slug = id.replace(/^city-/, "");
  return FAKE_CITIES[slug] ? slug : undefined;
}

/* Cleaner profiles that belong to an account: created on /onboarding,
   edited in Settings, keyed by user id. The demo cleaner account owns
   cleaner "1", so it can be tried without onboarding. */
type OwnedProfile = {
  id: string;
  citySlug: string;
  hourlyRate: number;
  bio: string | null;
  isAvailable: boolean;
  createdAt?: string; // set for profiles made on /onboarding
};

const OWNED_KEY = "m3allem.fakeProviders";

const DEMO_OWNED: Record<string, OwnedProfile> = {
  "u-provider": {
    id: "1",
    citySlug: "casablanca",
    hourlyRate: 60,
    bio: "Ménage complet, repassage et vitres. Travail soigné et ponctuel.",
    isAvailable: true,
  },
};

function readOwned(): Record<string, OwnedProfile> {
  try {
    return { ...DEMO_OWNED, ...JSON.parse(localStorage.getItem(OWNED_KEY) ?? "{}") };
  } catch {
    return { ...DEMO_OWNED };
  }
}

function saveOwned(userId: string, profile: OwnedProfile): void {
  try {
    const stored = JSON.parse(localStorage.getItem(OWNED_KEY) ?? "{}");
    localStorage.setItem(OWNED_KEY, JSON.stringify({ ...stored, [userId]: profile }));
  } catch {
    /* storage unavailable: the profile won't survive a refresh */
  }
}

/* Every cleaner search can find: the fake list, with the owned profiles
   merged in (their name and photo come from the account), plus the new
   ones. A new profile is visible right away: no approval step. */
function allCleaners(): FakeCleaner[] {
  const owned = Object.entries(readOwned()).map(([userId, profile]) => {
    const user = fakeUserById(userId);
    const base = FAKE_CLEANERS.find((c) => c.id === profile.id);
    return {
      id: profile.id,
      fullName: user?.fullName ?? base?.fullName ?? "",
      avatarUrl: user?.avatarUrl ?? null,
      citySlug: profile.citySlug,
      hourlyRate: profile.hourlyRate,
      bio: profile.bio,
      isAvailable: profile.isAvailable,
      ratingAvg: base?.ratingAvg ?? 0,
      reviewCount: base?.reviewCount ?? 0,
      memberSince: profile.createdAt,
    };
  });
  const ownedIds = new Set(owned.map((c) => c.id));
  return [...FAKE_CLEANERS.filter((c) => !ownedIds.has(c.id)), ...owned].map(withReviews);
}

/* Reviews clients left, newest first. */
function reviewsOf(providerId: string): StoredReview[] {
  return readReviews()
    .filter((r) => r.providerId === providerId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/* A new review moves the average: the server does the same in the
   transaction that saves the review (ratingAvg, reviewCount). */
function withReviews(cleaner: FakeCleaner): FakeCleaner {
  const added = reviewsOf(cleaner.id);
  if (added.length === 0) return cleaner;
  const count = cleaner.reviewCount + added.length;
  const sum = cleaner.ratingAvg * cleaner.reviewCount + added.reduce((total, r) => total + r.rating, 0);
  return { ...cleaner, reviewCount: count, ratingAvg: Math.round((sum / count) * 100) / 100 };
}

function toMine(cleaner: FakeCleaner): MyProviderProfile {
  return {
    id: cleaner.id,
    cityId: cityId(cleaner.citySlug),
    hourlyRate: cleaner.hourlyRate,
    bio: cleaner.bio ?? null,
    isAvailable: cleaner.isAvailable,
    ratingAvg: cleaner.ratingAvg,
    reviewCount: cleaner.reviewCount,
  };
}

/* The server reads the user from the access token, never from the body. */
function currentUserId(): string {
  const user = fakeUserFromToken(getAccessToken());
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  return user.id;
}

/* Same checks as the server; only the fields present are checked, so
   PATCH can send one field alone. */
function validateProfile(input: ProviderPatch): ErrorDetail[] {
  const details: ErrorDetail[] = [];
  if (input.cityId !== undefined && !slugFromCityId(input.cityId)) {
    details.push({ field: "cityId", code: "REQUIRED", message: "Choose a city." });
  }
  if (
    input.hourlyRate !== undefined &&
    (!Number.isFinite(input.hourlyRate) || input.hourlyRate < RATE_MIN || input.hourlyRate > RATE_MAX)
  ) {
    details.push({
      field: "hourlyRate",
      code: "RATE_OUT_OF_RANGE",
      message: `Between ${RATE_MIN} and ${RATE_MAX} MAD.`,
      params: { min: RATE_MIN, max: RATE_MAX },
    });
  }
  if (input.bio && input.bio.length > BIO_MAX) {
    details.push({
      field: "bio",
      code: "TOO_LONG",
      message: `At most ${BIO_MAX} characters.`,
      params: { max: BIO_MAX },
    });
  }
  return details;
}

const FAKE_AUTHORS = [
  "Sara M.", "Hamza B.", "Nora E.", "Adil K.", "Rim T.",
  "Anas L.", "Dounia S.", "Walid R.", "Hiba A.", "Taha O.",
];

const FAKE_COMMENTS = [
  "Very thorough work, the kitchen has never been this clean.",
  "Punctual, discreet and efficient. I'll book again.",
  "Great job on the windows, thank you!",
  "Friendly and careful with our things.",
  null,
  "Good work overall, arrived a little late.",
  "Excellent, everything was spotless.",
];

/* Deterministic fake reviews: review n of cleaner c is always the same, so
   pages are stable when you go back and forth. */
function fakeReview(cleanerId: string, n: number, average: number): Review {
  const seed = Number(cleanerId) * 31 + n * 7;
  const rating = Math.max(1, Math.min(5, Math.round(average + ((seed % 3) - 1) * 0.6)));
  const daysAgo = 3 + n * 9 + (seed % 5);
  return {
    id: `${cleanerId}-${n}`,
    rating,
    comment: FAKE_COMMENTS[seed % FAKE_COMMENTS.length] ?? null,
    author: { fullName: FAKE_AUTHORS[seed % FAKE_AUTHORS.length] ?? "Client", avatarUrl: null },
    createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
  };
}

function cityName(slug: string, locale: Locale): string {
  return FAKE_CITIES[slug]?.[locale] ?? slug;
}

/* ---------------- the functions the screens call ---------------- */

/* GET /api/v1/cities */
async function fakeListCities(locale: Locale): Promise<City[]> {
  await wait(150);
  return Object.keys(FAKE_CITIES).map((slug) => ({ id: cityId(slug), slug, name: cityName(slug, locale) }));
}

/* GET /api/v1/providers?city=&maxRate=&minRating=&available=&sort=&page=&perPage= */
async function fakeSearchProviders(
  filters: ProviderFilters,
  locale: Locale,
): Promise<Page<CleanerSummary>> {
  await wait(600);

  const matches = allCleaners().filter(
    (c) =>
      (!filters.city || c.citySlug === filters.city) &&
      (filters.maxRate === undefined || c.hourlyRate <= filters.maxRate) &&
      (filters.minRating === undefined || c.ratingAvg >= filters.minRating) &&
      (!filters.available || c.isAvailable),
  );

  const sorted = [...matches].sort((a, b) => {
    if (filters.sort === "price_asc") return a.hourlyRate - b.hourlyRate;
    if (filters.sort === "price_desc") return b.hourlyRate - a.hourlyRate;
    return b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount;
  });

  const start = (filters.page - 1) * filters.perPage;
  const data = sorted.slice(start, start + filters.perPage).map(({ citySlug, ...rest }) => ({
    ...rest,
    city: cityName(citySlug, locale),
  }));

  return { data, page: filters.page, perPage: filters.perPage, total: sorted.length };
}

/* GET /api/v1/providers/:id — answers 404 NOT_FOUND for an unknown id. */
async function fakeGetProvider(id: string, locale: Locale): Promise<ProviderProfile> {
  await wait(500);
  const cleaner = allCleaners().find((c) => c.id === id);
  if (!cleaner) throw new ApiError(404, "NOT_FOUND", "Provider not found");

  /* The fake list has numeric ids and no dates, so one is made up from the
     id; a profile made on /onboarding has its real date. */
  const { citySlug, memberSince, ...rest } = cleaner;
  return {
    ...rest,
    city: cityName(citySlug, locale),
    memberSince: memberSince ?? new Date(2025, (Number(id) || 0) % 12, 1).toISOString(),
  };
}

/* GET /api/v1/providers/:id/reviews?page=&perPage= — newest first. */
async function fakeListReviews(
  id: string,
  page: number,
  perPage: number,
): Promise<Page<Review>> {
  await wait(400);
  const cleaner = allCleaners().find((c) => c.id === id);
  if (!cleaner) throw new ApiError(404, "NOT_FOUND", "Provider not found");

  /* Real reviews first (newest), then the made-up ones of the fake list. */
  const added = reviewsOf(cleaner.id);
  const made = cleaner.reviewCount - added.length;
  const total = cleaner.reviewCount;
  const start = (page - 1) * perPage;
  const count = Math.max(0, Math.min(perPage, total - start));
  const data = Array.from({ length: count }, (_, i): Review => {
    const index = start + i;
    const real = added[index];
    if (real) return { id: real.id, rating: real.rating, comment: real.comment, author: real.author, createdAt: real.createdAt };
    return fakeReview(cleaner.id, index - added.length, made > 0 ? cleaner.ratingAvg : 0);
  });
  return { data, page, perPage, total };
}

/* POST /api/v1/providers — body { cityId, hourlyRate, bio? }
   201 { providerProfile } · 400 VALIDATION_FAILED · 403 NOT_PROVIDER (a
   client account) · 409 ALREADY_PROVIDER (this account already has one) */
async function fakeCreateMyProvider(input: NewProviderProfile): Promise<{ providerProfile: MyProviderProfile }> {
  await wait(800);
  const userId = currentUserId();
  if (fakeUserById(userId)?.role !== "provider") throw new ApiError(403, "NOT_PROVIDER");
  if (readOwned()[userId]) throw new ApiError(409, "ALREADY_PROVIDER");

  const details = validateProfile(input);
  if (details.length > 0) throw new ApiError(400, "VALIDATION_FAILED", "Some fields are invalid.", details);

  const profile: OwnedProfile = {
    id: crypto.randomUUID(),
    citySlug: slugFromCityId(input.cityId) ?? "",
    hourlyRate: input.hourlyRate,
    bio: input.bio?.trim() || null,
    isAvailable: true,
    createdAt: new Date().toISOString(),
  };
  saveOwned(userId, profile);
  return { providerProfile: myProfile(userId) };
}

/* GET /api/v1/providers/me
   200 { providerProfile, stats } · 403 NOT_PROVIDER (no cleaner profile yet) */
async function fakeGetMyProvider(): Promise<{ providerProfile: MyProviderProfile }> {
  await wait(250);
  const userId = currentUserId();
  if (!readOwned()[userId]) throw new ApiError(403, "NOT_PROVIDER");
  return { providerProfile: myProfile(userId) };
}

/* PATCH /api/v1/providers/me — body { cityId?, hourlyRate?, bio?, isAvailable? }
   200 { providerProfile } · 400 VALIDATION_FAILED · 403 NOT_PROVIDER
   A new rate only applies to new bookings: existing ones keep their price. */
async function fakeUpdateMyProvider(patch: ProviderPatch): Promise<{ providerProfile: MyProviderProfile }> {
  await wait(600);
  const userId = currentUserId();
  const current = readOwned()[userId];
  if (!current) throw new ApiError(403, "NOT_PROVIDER");

  const details = validateProfile(patch);
  if (details.length > 0) throw new ApiError(400, "VALIDATION_FAILED", "Some fields are invalid.", details);

  saveOwned(userId, {
    ...current,
    ...(patch.cityId !== undefined && { citySlug: slugFromCityId(patch.cityId) ?? current.citySlug }),
    ...(patch.hourlyRate !== undefined && { hourlyRate: patch.hourlyRate }),
    ...(patch.bio !== undefined && { bio: patch.bio?.trim() || null }),
    ...(patch.isAvailable !== undefined && { isAvailable: patch.isAvailable }),
  });
  return { providerProfile: myProfile(userId) };
}

function myProfile(userId: string): MyProviderProfile {
  const id = readOwned()[userId]?.id;
  const cleaner = allCleaners().find((c) => c.id === id);
  if (!cleaner) throw new ApiError(403, "NOT_PROVIDER");
  return toMine(cleaner);
}

/* Fake only, for the bookings fake: which cleaner profile an account owns,
   and a cleaner's public card without the network delay. */
export function fakeProviderIdOf(userId: string): string | null {
  return readOwned()[userId]?.id ?? null;
}

export function fakeCleanerCard(
  id: string,
  locale: Locale,
): { id: string; fullName: string; avatarUrl: string | null; city: string } | null {
  const cleaner = allCleaners().find((c) => c.id === id);
  if (!cleaner) return null;
  return { id: cleaner.id, fullName: cleaner.fullName, avatarUrl: cleaner.avatarUrl ?? null, city: cityName(cleaner.citySlug, locale) };
}

/* Fake only: the account that owns a cleaner profile (to notify them).
   null for the demo cleaners that have no account. */
export function fakeUserIdOfProvider(providerId: string): string | null {
  return Object.entries(readOwned()).find(([, profile]) => profile.id === providerId)?.[0] ?? null;
}

/* ---------------- the real endpoints (Oumaima) ---------------- */

export type ServerCity = { id: string; slug: string; nameFr: string; nameAr: string; nameEn: string };

export function cityLabel(city: ServerCity, locale: Locale): string {
  return locale === "ar" ? city.nameAr : locale === "en" ? city.nameEn : city.nameFr;
}

/* GET /api/v1/cities — 200 { data: City[] } with the three names. Sorted by
   name in the caller's language for the pickers. */
export async function listCities(locale: Locale): Promise<City[]> {
  if (USE_FAKE_API) return fakeListCities(locale);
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
  if (USE_FAKE_API) return fakeSearchProviders(filters, locale);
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
  if (USE_FAKE_API) return fakeGetProvider(id, locale);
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
  if (USE_FAKE_API) return fakeListReviews(id, page, perPage);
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

/* ---------------- my own cleaner profile: the real endpoints (Iman) ---------------- */

/* The server's validation details all say INVALID_FIELD: the field tells us
   which rule failed, so the form shows the same messages as with the fake. */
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
  if (USE_FAKE_API) return fakeCreateMyProvider(input);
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
  if (USE_FAKE_API) return fakeGetMyProvider();
  const { providerProfile } = await api.get<{ providerProfile: MyProviderProfile }>("/providers/me");
  return { providerProfile };
}

/* PATCH /api/v1/providers/me — body { cityId?, hourlyRate?, bio?, isAvailable? }
   200 { providerProfile } · 400 VALIDATION_FAILED · 403 NOT_PROVIDER */
export async function updateMyProvider(patch: ProviderPatch): Promise<{ providerProfile: MyProviderProfile }> {
  if (USE_FAKE_API) return fakeUpdateMyProvider(patch);
  try {
    return await api.patch<{ providerProfile: MyProviderProfile }>("/providers/me", patch);
  } catch (error) {
    throw withProfileCodes(error);
  }
}
