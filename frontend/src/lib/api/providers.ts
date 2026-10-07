/* The cleaners API, as the screens see it. Today it answers from fake data
   after a short delay, so loading states are visible. When the backend routes
   exist, only the bodies of these functions change: they become fetch calls
   to GET /api/v1/providers and GET /api/v1/cities, and no screen is touched.
   The shapes below follow the API contract in the blueprint. */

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
  slug: string;
  name: string; // in the caller's language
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

type FakeCleaner = Omit<CleanerSummary, "city"> & { citySlug: string };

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

function cityName(slug: string, locale: Locale): string {
  return FAKE_CITIES[slug]?.[locale] ?? slug;
}

/* ---------------- the functions the screens call ---------------- */

/* GET /api/v1/cities */
export async function listCities(locale: Locale): Promise<City[]> {
  await wait(150);
  return Object.keys(FAKE_CITIES).map((slug) => ({ slug, name: cityName(slug, locale) }));
}

/* GET /api/v1/providers?city=&maxRate=&minRating=&available=&sort=&page=&perPage= */
export async function searchProviders(
  filters: ProviderFilters,
  locale: Locale,
): Promise<Page<CleanerSummary>> {
  await wait(600);

  const matches = FAKE_CLEANERS.filter(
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
