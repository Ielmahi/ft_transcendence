import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { CleanerCard, type CleanerSummary } from "../components/provider/CleanerCard";
import { Button } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { Icon, type IconName } from "../components/ui/Icon";

/* Sample data until GET /api/v1/providers exists. */
const featured: CleanerSummary[] = [
  {
    id: "1",
    fullName: "Fatima Zahra",
    photoUrl: "/images/cleaner-1.jpg",
    city: "Casablanca",
    hourlyRate: 60,
    ratingAvg: 4.9,
    reviewCount: 124,
    bio: "Ménage complet, repassage et vitres. Travail soigné et ponctuel.",
    isAvailable: true,
  },
  {
    id: "2",
    fullName: "Khadija Amrani",
    photoUrl: "/images/cleaner-2.jpg",
    city: "Casablanca",
    hourlyRate: 55,
    ratingAvg: 4.8,
    reviewCount: 96,
    bio: "Repassage et rangement. Discrète, rapide et organisée.",
    isAvailable: true,
  },
  {
    id: "3",
    fullName: "Youssef Alami",
    photoUrl: "/images/cleaner-3.jpg",
    city: "Casablanca",
    hourlyRate: 65,
    ratingAvg: 4.9,
    reviewCount: 210,
    bio: "Vitres, grand ménage et nettoyage après travaux.",
    isAvailable: true,
  },
];

const CITIES = ["Casablanca", "Rabat", "Marrakech", "Tanger", "Fès", "Agadir"];

/* Each trust point and the icon that illustrates it. */
const TRUST: { key: string; icon: IconName }[] = [
  { key: "reviews", icon: "star" },
  { key: "nearYou", icon: "pin" },
  { key: "prices", icon: "check" },
  { key: "economy", icon: "user" },
];
const STEPS = ["city", "pick", "book", "review"] as const;

/* The photo sits under the text, so the cream fades over its left side until
   the headline is readable. Written as a gradient rather than a second image
   so it follows the sand token. */
const heroFade =
  "linear-gradient(to right," +
  " var(--color-sand) 0%," +
  " var(--color-sand) 34%," +
  " color-mix(in srgb, var(--color-sand) 55%, transparent) 50%," +
  " transparent 72%)";

export function Landing() {
  const { t } = useTranslation();

  return (
    <div>
      {/* ---------- hero: full width, photo bleeding to the edges ---------- */}
      <section className="relative isolate bg-sand">
        {/* Mirrored in Arabic: the text moves to the right, so the subject has
            to move to the left. The photo carries no writing, so flipping it is
            safe; an image with text would need a second asset instead. */}
        <img
          src="/images/hero.jpg"
          alt={t("landing.heroAlt")}
          className="absolute inset-0 h-full w-full object-cover object-[right_10%] rtl:-scale-x-100"
        />
        {/* In Arabic the text sits on the right, so the fade is mirrored. */}
        <div
          className="absolute inset-0 hidden lg:block rtl:-scale-x-100"
          style={{ background: heroFade }}
        />
        {/* Small screens have no room for a side-by-side split. */}
        <div className="absolute inset-0 bg-sand/85 lg:hidden" />

        <Container className="relative py-16 sm:py-20 lg:py-28">
          <div className="max-w-xl">
            <p className="whitespace-pre-line text-xs uppercase tracking-[0.2em] text-clay-500">
              {t("landing.kicker")}
            </p>

            <h1 className="mt-6 whitespace-pre-line font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              {t("landing.title")}
            </h1>

            <p className="mt-6 whitespace-pre-line text-lg text-muted">
              {t("landing.subtitle")}
            </p>

            <form className="mt-10 flex flex-col gap-2 rounded-card bg-surface p-2 shadow-sm sm:flex-row">
              <label className="flex flex-1 items-center px-3">
                <span className="sr-only">{t("common.city")}</span>
                <select
                  className="h-11 w-full bg-transparent text-sm focus:outline-none"
                  defaultValue="Casablanca"
                >
                  {CITIES.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
              </label>

              <Button type="submit">
                {t("landing.search")}
                <Icon name="arrow" className="h-4 w-4" />
              </Button>
            </form>

            <ul className="mt-8 grid gap-3 text-sm text-ink/80 sm:grid-cols-2">
              {TRUST.map(({ key, icon }) => (
                <li key={key} className="flex items-center gap-2">
                  <Icon name={icon} className="h-4 w-4 text-clay-500" />
                  {t(`landing.trust.${key}`)}
                </li>
              ))}
            </ul>
          </div>
        </Container>

        <p className="absolute bottom-8 end-8 hidden whitespace-pre-line text-end font-script text-xl leading-tight text-white drop-shadow lg:block">
          {t("landing.handwritten")}
        </p>
      </section>

      {/* ---------- featured cleaners ---------- */}
      <Container className="py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 dir="auto" className="font-display text-3xl">
            {t("landing.featured", { city: "Casablanca" })}
          </h2>
          <Link
            to="/cleaners"
            className="whitespace-nowrap text-sm text-brand-600 underline underline-offset-4 hover:text-brand-700"
          >
            {t("common.seeAll")}
            <Icon name="arrow" className="ms-1 inline h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((cleaner) => (
            <CleanerCard key={cleaner.id} cleaner={cleaner} />
          ))}
        </div>
      </Container>

      {/* ---------- how it works ---------- */}
      <Container className="pb-16">
        <h2 className="font-display text-3xl">{t("landing.howItWorks")}</h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((key, index) => (
            <li key={key} className="space-y-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 font-medium text-brand-600">
                {index + 1}
              </span>
              <h3 className="font-semibold">{t(`landing.steps.${key}.title`)}</h3>
              <p className="text-sm text-muted">{t(`landing.steps.${key}.text`)}</p>
            </li>
          ))}
        </ol>
      </Container>

      {/* ---------- closing band: full width ---------- */}
      <section className="relative isolate">
        <img
          src="/images/city-band.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-[center_82%]"
        />

        <Container className="relative py-18">
          <p className="whitespace-pre-line font-script text-3xl leading-tight text-clay-600">
            {t("landing.closing")}
          </p>
        </Container>
      </section>
    </div>
  );
}
