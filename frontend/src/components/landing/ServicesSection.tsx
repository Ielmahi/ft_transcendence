import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { MINIMUM_HOURS } from "../../lib/booking/homeRules";
import { buttonClasses } from "../ui/Button";
import { Icon, type IconName } from "../ui/Icon";
import { Reveal } from "../ui/Reveal";

/* The two kinds of cleaning the site offers, side by side: what each one
   includes, and how long it takes for a 2-room flat (the same hour rules as
   the booking form, so the page and the form never disagree). Answers the
   question every client has: "what exactly will they do?". */

const SERVICES: { key: "regular" | "deep"; icon: IconName; featured: boolean }[] = [
  { key: "regular", icon: "home", featured: false },
  { key: "deep", icon: "sparkle", featured: true },
];

export function ServicesSection() {
  const { t } = useTranslation();

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {SERVICES.map(({ key, icon, featured }, index) => {
        const items = t(`landing.services.${key}.items`, { returnObjects: true }) as string[];
        return (
          <Reveal key={key} delay={index * 0.06} className="h-full">
            <article
              className={`flex h-full flex-col rounded-card p-6 sm:p-8 ${
                featured ? "bg-forest text-white" : "border border-line bg-surface"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full ${
                    featured ? "bg-brand-500 text-forest" : "bg-brand-50 text-brand-600"
                  }`}
                >
                  <Icon name={icon} className="h-6 w-6" />
                </span>
                {featured && (
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-500">
                    {t("landing.services.popular")}
                  </span>
                )}
              </div>

              <h3 className="mt-6 text-2xl font-semibold tracking-tight">
                {t(`nav.servicesMenu.${key}.title`)}
              </h3>
              <p className={`mt-1 ${featured ? "text-white/75" : "text-muted"}`}>
                {t(`landing.services.${key}.tagline`)}
              </p>

              <ul className="mt-6 flex-1 space-y-3">
                {items.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        featured ? "bg-brand-500/20 text-brand-500" : "bg-brand-50 text-brand-600"
                      }`}
                    >
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </span>
                    <span className={featured ? "text-white/90" : ""}>{item}</span>
                  </li>
                ))}
              </ul>

              <div
                className={`mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-6 ${
                  featured ? "border-white/15" : "border-line"
                }`}
              >
                <p className={`flex items-center gap-2 text-sm ${featured ? "text-white/75" : "text-muted"}`}>
                  <Icon name="clock" className="h-4 w-4" />
                  {t("landing.services.from", { hours: MINIMUM_HOURS[key].rooms2 })}
                </p>
                <Link
                  to="/cleaners"
                  className={buttonClasses({ variant: featured ? "primary" : "secondary" })}
                >
                  {t("landing.services.cta")}
                  <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </div>
            </article>
          </Reveal>
        );
      })}
    </div>
  );
}
