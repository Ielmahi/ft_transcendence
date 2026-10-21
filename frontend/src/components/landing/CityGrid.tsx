import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { searchProviders, type City } from "../../lib/api/providers";
import { Icon } from "../ui/Icon";
import { Skeleton } from "../ui/Skeleton";

/* "Explore by city": one tile per city with how many cleaners it has and
   the lowest hourly rate there, both read from the search API. A city with
   nobody yet says so instead of showing a zero. */

type Stats = Record<string, { count: number; from: number } | undefined>;

export function CityGrid({ cities }: { cities: City[] }) {
  const { t, i18n } = useTranslation();
  const [stats, setStats] = useState<Stats | null>(null);

  /* One small request per city: sorted by price, one result, so the answer
     carries both the total and the cheapest rate. */
  useEffect(() => {
    if (cities.length === 0) return;
    let current = true;
    const locale = i18n.language as "fr" | "ar" | "en";
    Promise.all(
      cities.map((city) =>
        searchProviders({ city: city.slug, sort: "price_asc", page: 1, perPage: 1 }, locale)
          .then((page) => [city.slug, { count: page.total, from: page.data[0]?.hourlyRate ?? 0 }] as const)
          .catch(() => [city.slug, undefined] as const),
      ),
    ).then((entries) => current && setStats(Object.fromEntries(entries)));
    return () => {
      current = false;
    };
  }, [cities, i18n.language]);

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cities.map((city) => {
        const cityStats = stats?.[city.slug];
        const empty = stats !== null && (!cityStats || cityStats.count === 0);
        return (
          <li key={city.slug}>
            <Link
              to={`/cleaners?city=${city.slug}`}
              className="group flex items-center gap-4 rounded-card border border-line bg-surface p-5 transition-colors hover:border-brand-600/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-field bg-brand-50 text-brand-600">
                <Icon name="pin" className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold tracking-tight">{city.name}</span>
                {stats === null ? (
                  <Skeleton className="mt-1 h-4 w-32" />
                ) : empty ? (
                  <span className="block text-sm text-muted">{t("landing.byCity.soon")}</span>
                ) : (
                  <span className="block text-sm text-muted">
                    {t("landing.byCity.count", { count: cityStats!.count })}
                    {" · "}
                    {t("landing.byCity.from", { rate: cityStats!.from })}
                  </span>
                )}
              </span>
              <Icon
                name="arrow"
                className="h-5 w-5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600 rtl:group-hover:-translate-x-0.5"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
