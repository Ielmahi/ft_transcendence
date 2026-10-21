import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { City } from "../../lib/api/providers";
import { Avatar } from "../ui/Avatar";
import { Icon } from "../ui/Icon";
import { Rating } from "../ui/Rating";
import { Reveal } from "../ui/Reveal";

/* The four steps, each with a small piece of the real interface it refers
   to (the city chips, a cleaner row, the price summary, the stars), built
   from the same components as the app instead of screenshots. The pieces are
   pictures of the step: hidden from screen readers, the text says it all. */

const STEPS = ["city", "pick", "book", "review"] as const;

export function HowItWorks({ cities }: { cities: City[] }) {
  const { t } = useTranslation();

  const previews: Record<(typeof STEPS)[number], ReactNode> = {
    city: (
      <div className="flex flex-wrap gap-1.5">
        {cities.slice(0, 3).map((city, index) => (
          <span
            key={city.slug}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              index === 0 ? "bg-brand-600 text-white" : "border border-line bg-surface text-muted"
            }`}
          >
            {city.name}
          </span>
        ))}
      </div>
    ),
    pick: (
      <div className="flex items-center gap-2">
        <Avatar name="Fatima Zahra" size="sm" />
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">Fatima Zahra</p>
          <Rating value={4.9} size="sm" />
        </div>
      </div>
    ),
    book: (
      <div className="space-y-1 text-xs">
        <p className="flex justify-between text-muted">
          <span dir="ltr">3 h × 60 MAD</span>
          <span dir="ltr">180 MAD</span>
        </p>
        <p className="flex justify-between border-t border-line pt-1 font-semibold">
          <span>{t("booking.estimatedTotal")}</span>
          <span dir="ltr">180 MAD</span>
        </p>
      </div>
    ),
    review: (
      <div className="flex items-center gap-2">
        <Rating value={5} size="sm" />
        <Icon name="check" className="h-4 w-4 text-ok" />
      </div>
    ),
  };

  return (
    <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map((key, index) => (
        <li key={key}>
          <Reveal delay={index * 0.06} className="flex h-full flex-col rounded-card border border-line bg-surface p-5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
              {index + 1}
            </span>
            <h3 className="mt-4 text-lg font-semibold tracking-tight">{t(`landing.steps.${key}.title`)}</h3>
            <p className="mt-1 text-sm text-muted">{t(`landing.steps.${key}.text`)}</p>
            <div aria-hidden="true" className="mt-auto pt-5">
              <div className="rounded-field border border-line bg-ground p-3">{previews[key]}</div>
            </div>
          </Reveal>
        </li>
      ))}
    </ol>
  );
}
