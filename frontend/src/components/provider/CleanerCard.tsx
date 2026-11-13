import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "../ui/Avatar";
import { buttonClasses } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Rating } from "../ui/Rating";
import type { CleanerSummary } from "../../lib/api/providers";

export type { CleanerSummary };

type CleanerCardProps = {
  cleaner: CleanerSummary;
  friend?: { status: "none" | "friends" | "pending"; onAdd: () => Promise<void> };
};

function QuickAdd({
  status,
  onAdd,
  name,
}: {
  status: "none" | "friends" | "pending";
  onAdd: () => Promise<void>;
  name: string;
}) {
  const { t } = useTranslation();
  const [sending, setSending] = useState(false);

  if (status !== "none") {
    const label = t(status === "friends" ? "friends.friends" : "friends.requestSent");
    return (
      <span
        title={label}
        className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600"
      >
        <Icon name={status === "friends" ? "check" : "clock"} className="h-4 w-4" />
        <span className="sr-only">{label}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={sending}
      title={t("friends.add")}
      aria-label={`${t("friends.add")}: ${name}`}
      onClick={async () => {
        setSending(true);
        try {
          await onAdd();
        } finally {
          setSending(false);
        }
      }}
      className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 items-center justify-center rounded-full border border-line text-brand-600 transition-colors hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50"
    >
      <Icon name="plus" className="h-4 w-4" />
    </button>
  );
}

export function CleanerCard({ cleaner, friend }: CleanerCardProps) {
  const { t } = useTranslation();
  const { id, fullName, avatarUrl, city, hourlyRate, ratingAvg, reviewCount, bio, isAvailable } =
    cleaner;

  return (
    <article className="group flex h-full flex-col rounded-card border border-line bg-surface transition-colors hover:border-brand-600/40">
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start gap-3">
          <Avatar name={fullName} src={avatarUrl} size="md" />
          <div className="min-w-0 flex-1">
            <h3 dir="auto" className="truncate text-lg font-semibold leading-snug tracking-tight">
              {fullName}
            </h3>
            <p className="flex items-center gap-1 text-sm text-muted">
              <Icon name="pin" className="h-4 w-4" />
              <span dir="auto">{city}</span>
            </p>
          </div>
          {friend && <QuickAdd status={friend.status} onAdd={friend.onAdd} name={fullName} />}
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

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="whitespace-nowrap text-lg font-semibold">
            {hourlyRate > 0 ? hourlyRate : "—"}{" "}
            <span className="text-sm font-normal text-muted">{t("common.perHour")}</span>
          </p>

          <Link
            to={`/cleaners/${id}`}
            className={buttonClasses({
              size: "sm",
              variant: isAvailable ? "primary" : "secondary",
              className: "shrink-0 whitespace-nowrap",
            })}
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
