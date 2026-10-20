import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "../ui/Avatar";
import { buttonClasses } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Rating } from "../ui/Rating";
import type { CleanerSummary } from "../../lib/api/providers";

/* Re-exported so screens can import the card and its data type together. */
export type { CleanerSummary };

type CleanerCardProps = {
  cleaner: CleanerSummary;
};

/* A flat card: avatar, name and city on one line, then rating, bio and
   price. No cover image: it looks complete whether the cleaner uploaded a
   picture or not. */
export function CleanerCard({ cleaner }: CleanerCardProps) {
  const { t } = useTranslation();
  const { id, fullName, avatarUrl, city, hourlyRate, ratingAvg, reviewCount, bio, isAvailable } =
    cleaner;

  return (
    <article className="group flex h-full flex-col rounded-card border border-line bg-surface transition-colors hover:border-brand-600/40">
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start gap-3">
          <Avatar name={fullName} src={avatarUrl} size="md" />
          <div className="min-w-0 flex-1">
            <h3 dir="auto" className="text-lg font-semibold leading-snug tracking-tight">
              {fullName}
            </h3>
            <p className="flex items-center gap-1 text-sm text-muted">
              <Icon name="pin" className="h-4 w-4" />
              <span dir="auto">{city}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Rating value={ratingAvg} count={reviewCount} size="sm" />
          {!isAvailable && (
            <span className="shrink-0 rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-muted">
              {t("common.unavailable")}
            </span>
          )}
        </div>

        {bio && (
          <p dir="auto" className="line-clamp-2 text-sm text-muted">
            “{bio}”
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-lg font-semibold">
            {/* "—" while a new cleaner hasn't typed a rate yet (onboarding preview). */}
            {hourlyRate > 0 ? hourlyRate : "—"}{" "}
            <span className="text-sm font-normal text-muted">{t("common.perHour")}</span>
          </p>

          {/* An unavailable cleaner's profile stays open (reviews, rate, bio);
              only booking is blocked, on the profile itself. The quieter
              button tells the two apart at a glance. */}
          <Link
            to={`/cleaners/${id}`}
            className={buttonClasses({ size: "sm", variant: isAvailable ? "primary" : "secondary" })}
          >
            {t("common.viewProfile")}
            <Icon
              name="arrow"
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
