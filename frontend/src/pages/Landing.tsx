import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { CleanerCard, type CleanerSummary } from "../components/provider/CleanerCard";
import { CleanerCardSkeleton } from "../components/provider/CleanerCardSkeleton";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { Icon } from "../components/ui/Icon";
import { Reveal } from "../components/ui/Reveal";
import { RotatingWord } from "../components/ui/RotatingWord";
import { searchProviders } from "../lib/api/providers";
import { useCities } from "../lib/hooks/useCities";

/* How many cleaners the home page shows for the chosen city. */
const FEATURED_COUNT = 3;

const STEPS = ["city", "pick", "book", "review"] as const;

export function Landing() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const cityOptions = useCities();
  const [city, setCity] = useState("casablanca");
  /* The headline cycles through example cities until the visitor picks one;
     from then on it names their city, so headline and results always agree. */
  const [picked, setPicked] = useState(false);
  const cities = t("landing.cities", { returnObjects: true }) as string[];
  const cityName = cityOptions.find((option) => option.slug === city)?.name ?? "";

  /* The best-rated cleaners of the city picked in the hero, so the section
     below always answers the visitor's own choice. null while loading. */
  const [featured, setFeatured] = useState<CleanerSummary[] | null>(null);
  useEffect(() => {
    /* If the city changes again before this answer arrives, the old answer
       is ignored instead of replacing the newer one. */
    let current = true;
    setFeatured(null);
    searchProviders(
      { city, sort: "rating", available: true, page: 1, perPage: FEATURED_COUNT },
      i18n.language as "fr" | "ar" | "en",
    )
      .then((page) => current && setFeatured(page.data))
      .catch(() => current && setFeatured([]));
    return () => {
      current = false;
    };
  }, [city, i18n.language]);

  /* The hero search is a real form: submitting it opens the results page with
     the chosen city already in the URL. */
  function onSearch(event: FormEvent) {
    event.preventDefault();
    navigate(`/cleaners?city=${city}`);
  }

  return (
    <div>
      {/* ---------- hero: plain and flat, the search is the point ---------- */}
      <section className="border-b border-line bg-surface">
        {/* No entrance animation up here: the first thing a visitor sees is on
            screen at once, not fading in. Sections further down still reveal
            as they scroll into view. */}
        <Container className="flex flex-col items-center py-16 text-center sm:py-24">
          <p className="text-sm font-medium text-brand-700">{t("landing.badge")}</p>

          <h1 className="mt-4 max-w-4xl font-display text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
            {t("landing.titleBefore")}{" "}
            <RotatingWord words={picked && cityName ? [cityName] : cities} className="text-brand-600" />
          </h1>

          <p className="mt-6 max-w-xl text-lg text-muted">{t("landing.subtitle")}</p>

          <div className="w-full max-w-xl">
            <form
              onSubmit={onSearch}
              className="mt-10 flex flex-col gap-2 rounded-card border border-line bg-surface p-2 sm:flex-row"
            >
              <label className="flex flex-1 items-center gap-2 px-3 text-muted">
                <Icon name="pin" className="h-5 w-5" />
                <span className="sr-only">{t("common.city")}</span>
                <select
                  className="h-11 w-full bg-transparent text-ink focus:outline-none"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setPicked(true);
                  }}
                >
                  {cityOptions.map((option) => (
                    <option key={option.slug} value={option.slug}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit">
                {t("landing.search")}
                <Icon name="arrow" className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </Container>
      </section>

      {/* ---------- featured cleaners, for the city picked above ---------- */}
      <Container className="py-16">
        <Reveal className="flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            <bdi>{t("landing.featured", { city: cityName })}</bdi>
          </h2>
          <Link
            to={`/cleaners?city=${city}`}
            className="group inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            {t("common.seeAll")}
            <Icon
              name="arrow"
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
            />
          </Link>
        </Reveal>

        {featured === null && (
          <div role="status" className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <span className="sr-only">{t("search.loading")}</span>
            {Array.from({ length: FEATURED_COUNT }, (_, i) => (
              <CleanerCardSkeleton key={i} />
            ))}
          </div>
        )}

        {featured?.length === 0 && (
          <p className="mt-10 rounded-card border border-dashed border-line px-6 py-10 text-center text-muted">
            {t("landing.featuredEmpty", { city: cityName })}
          </p>
        )}

        {featured && featured.length > 0 && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((cleaner) => (
              <CleanerCard key={cleaner.id} cleaner={cleaner} />
            ))}
          </div>
        )}
      </Container>

      {/* ---------- how it works ---------- */}
      <section className="border-y border-line bg-surface">
        <Container className="py-20">
          <Reveal>
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("landing.howItWorks")}
            </h2>
          </Reveal>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((key, index) => (
              <li key={key}>
                <Reveal delay={index * 0.08} className="space-y-3">
                  <span className="text-sm font-semibold text-brand-600">0{index + 1}</span>
                  <h3 className="text-lg font-semibold tracking-tight">
                    {t(`landing.steps.${key}.title`)}
                  </h3>
                  <p className="text-sm text-muted">{t(`landing.steps.${key}.text`)}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* ---------- closing call to action ---------- */}
      <Container className="py-20">
        <Reveal>
          <div className="rounded-card bg-ink px-8 py-16 text-center sm:px-16">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {t("landing.cta.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-md text-white/70">{t("landing.cta.text")}</p>
            <Link to="/cleaners" className={buttonClasses({ size: "lg", className: "mt-8" })}>
              {t("landing.cta.button")}
              <Icon name="arrow" className="h-5 w-5" />
            </Link>
          </div>
        </Reveal>
      </Container>
    </div>
  );
}
