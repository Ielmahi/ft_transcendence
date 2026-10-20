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

/* The identity is the avatar, not a cover photo: it looks complete whether the
   cleaner uploaded a picture or not. */
export function CleanerCard({ cleaner }: CleanerCardProps) {
  const { t } = useTranslation();
  const { id, fullName, avatarUrl, city, hourlyRate, ratingAvg, reviewCount, bio, isAvailable } =
    cleaner;

  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-line bg-surface transition duration-300 hover:-translate-y-1 hover:border-brand-100 hover:shadow-xl hover:shadow-brand-500/10">
      <div className="relative h-20 bg-gradient-to-br from-brand-500 via-brand-500/60 to-brand-100">
        {!isAvailable && (
          <span className="absolute end-3 top-3 rounded-full bg-surface/90 px-2.5 py-0.5 text-xs font-medium text-muted">
            {t("common.unavailable")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-5 pb-5">
        <div className="-mt-10 flex items-end justify-between gap-3">
          {/* The ring separates the avatar from the green band behind it. */}
          <span className="rounded-full ring-4 ring-surface">
            <Avatar name={fullName} src={avatarUrl} size="lg" />
          </span>
          <span className="shrink-0">
            <Rating value={ratingAvg} count={reviewCount} size="sm" />
          </span>
        </div>

        <div>
          <h3 dir="auto" className="text-lg font-semibold tracking-tight">
            {fullName}
          </h3>
          <p className="flex items-center gap-1 text-sm text-muted">
            <Icon name="pin" className="h-4 w-4" />
            <span dir="auto">{city}</span>
          </p>
        </div>

        {bio && (
          <p dir="auto" className="line-clamp-2 text-sm text-muted">
            “{bio}”
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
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
