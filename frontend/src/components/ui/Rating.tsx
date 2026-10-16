import { useTranslation } from "react-i18next";
type RatingProps = {
  value: number;
  count?: number;
  size?: "sm" | "md";
};

/* A single star. Filled tells it which colour to use; the shape is the same. */
function Star({ filled, className }: { filled: boolean; className: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={`${className} ${filled ? "text-star" : "text-line"}`}
      fill="currentColor"
    >
      <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
    </svg>
  );
}

export function Rating({ value, count, size = "md" }: RatingProps) {
  const { t } = useTranslation();
  const rounded = Math.round(value);
  const star = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  const text = size === "sm" ? "text-xs" : "text-sm";

  /* No reviews yet: "New" rather than five empty stars and a 0.0, which
     would read as a bad rating. */
  if (count === 0) {
    return (
      <span className={`inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-600 ${text}`}>
        {t("common.new")}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 ${text}`}>
      <span className="inline-flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} filled={i <= rounded} className={star} />
        ))}
      </span>

      <span className="font-medium text-ink">{value.toFixed(1)}</span>
      {count !== undefined && <span className="text-muted">({count})</span>}

      {/* The stars are decorative, so the real value is announced here. */}
      <span className="sr-only">
        {t("common.ratingOutOfFive", { value: value.toFixed(1) })}
        {count !== undefined ? `, ${t("common.reviews", { count })}` : ""}
      </span>
    </span>
  );
}
