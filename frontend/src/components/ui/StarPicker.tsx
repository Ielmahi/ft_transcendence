import { useState } from "react";
import { useTranslation } from "react-i18next";

/* Choosing 1 to 5 stars. Five real radio buttons drawn as stars: Tab reaches
   the group, the arrow keys change the rating, and a screen reader says
   "4 stars, Very good, 4 of 5". Hovering previews a rating before the click. */

type StarPickerProps = {
  label: string;
  value: number; // 0 = nothing chosen yet
  onChange: (rating: number) => void;
  error?: string;
};

const RATINGS = [1, 2, 3, 4, 5];

export function StarPicker({ label, value, onChange, error }: StarPickerProps) {
  const { t } = useTranslation();
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <fieldset aria-invalid={error ? true : undefined}>
      <legend className="text-sm font-medium text-ink">{label}</legend>

      <div className="mt-2 flex items-center gap-4">
        <div className="flex" onPointerLeave={() => setHover(0)}>
          {RATINGS.map((rating) => (
            <label
              key={rating}
              onPointerEnter={() => setHover(rating)}
              className="cursor-pointer rounded-full p-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500"
            >
              <input
                type="radio"
                name="rating"
                value={rating}
                checked={value === rating}
                onChange={() => onChange(rating)}
                className="sr-only"
              />
              <svg
                viewBox="0 0 20 20"
                aria-hidden="true"
                fill="currentColor"
                className={`h-9 w-9 transition-transform hover:scale-110 ${rating <= shown ? "text-star" : "text-line"}`}
              >
                <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
              </svg>
              <span className="sr-only">
                {t("review.stars", { count: rating })}, {t(`review.levels.${rating}`)}
              </span>
            </label>
          ))}
        </div>

        {/* The word for the rating, so the stars aren't the only signal. */}
        <span aria-hidden="true" className="text-sm font-medium text-muted">
          {shown > 0 ? t(`review.levels.${shown}`) : ""}
        </span>
      </div>

      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
