import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "../ui/Avatar";
import { Button, buttonClasses } from "../ui/Button";
import { Rating } from "../ui/Rating";

/* What a card needs from a cleaner. The search endpoint returns exactly this
   shape, so the card can be dropped straight onto a results page. */
export type CleanerSummary = {
  id: string;
  fullName: string;
  photoUrl?: string | null;
  city: string;
  hourlyRate: number;
  ratingAvg: number;
  reviewCount: number;
  bio?: string | null;
  isAvailable: boolean;
};

type CleanerCardProps = {
  cleaner: CleanerSummary;
};

export function CleanerCard({ cleaner }: CleanerCardProps) {
  const { t } = useTranslation();
  const { id, fullName, photoUrl, city, hourlyRate, ratingAvg, reviewCount, bio, isAvailable } =
    cleaner;

  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-line bg-surface">
      <div className="relative aspect-[4/3] bg-sand">
        {photoUrl ? (
          <img src={photoUrl} alt={fullName} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Avatar name={fullName} size="lg" />
          </div>
        )}

        {!isAvailable && (
          <span className="absolute top-3 end-3 rounded-full bg-surface/90 px-2.5 py-0.5 text-xs font-medium text-muted">
            {t("common.unavailable")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          {/* dir="auto": a Latin name inside an Arabic page keeps its own
              direction, so punctuation and ellipsis do not jump. */}
          <h3 dir="auto" className="min-w-0 flex-1 text-lg font-semibold">
            {fullName}
          </h3>
          <span className="shrink-0">
            <Rating value={ratingAvg} count={reviewCount} size="sm" />
          </span>
        </div>

        <p dir="auto" className="text-sm text-muted">
          {city}
        </p>

        {bio && (
          <p dir="auto" className="line-clamp-2 text-sm text-muted">
            “{bio}”
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <p className="text-lg font-semibold">
            {hourlyRate} <span className="text-sm font-normal text-muted">{t("common.perHour")}</span>
          </p>

          {isAvailable ? (
            <Link to={`/cleaners/${id}`} className={buttonClasses({ size: "sm" })}>
              {t("common.viewProfile")}
            </Link>
          ) : (
            <Button size="sm" disabled>
              {t("common.viewProfile")}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
