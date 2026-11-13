import { useTranslation } from "react-i18next";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { Rating } from "./Rating";
import { StatusPill } from "./StatusPill";

const card = "rounded-card bg-surface p-5 text-ink shadow-lift";

export function BookingPreview({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  const name = t("preview.booking.name");

  return (
    <figure className={`relative max-w-md pb-6 ${className}`}>
      <figcaption className="sr-only">{t("preview.booking.label")}</figcaption>

      <div aria-hidden="true" className={card}>
        <div className="flex items-center gap-3">
          <Avatar name={name} online />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
              <Icon name="pin" className="h-3.5 w-3.5" />
              {t("preview.booking.city")}
            </p>
          </div>
          <p className="shrink-0 text-end">
            <span className="font-mono text-lg font-medium">90</span>{" "}
            <span className="text-sm text-muted">{t("common.perHour")}</span>
          </p>
        </div>

        <div className="mt-3">
          <Rating value={4.9} count={38} size="sm" />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
          <span className="flex items-center gap-2 text-sm text-muted">
            <Icon name="calendar" className="h-4 w-4" />
            {t("preview.booking.when")}
          </span>
          <StatusPill status="accepted" />
        </div>
      </div>

      <p
        aria-hidden="true"
        className="absolute bottom-0 end-6 max-w-[16rem] rounded-2xl rounded-ee-md bg-brand-600 px-4 py-2.5 text-sm font-medium text-on-brand shadow-lift"
      >
        {t("preview.booking.message")}
      </p>
    </figure>
  );
}

export function BookingRequestPreview({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  const name = t("preview.request.name");

  return (
    <figure className={`max-w-sm ${className}`}>
      <figcaption className="sr-only">{t("preview.request.label")}</figcaption>

      <div aria-hidden="true" className={card}>
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-on-brand">
              <Icon name="bell" className="h-4 w-4" />
            </span>
            {t("preview.request.title")}
          </p>
          <StatusPill status="requested" />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Avatar name={name} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
              <Icon name="pin" className="h-3.5 w-3.5" />
              {t("preview.request.city")}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2 rounded-field bg-sand p-3 text-sm">
          <p className="flex items-center gap-2 text-muted">
            <Icon name="calendar" className="h-4 w-4" />
            {t("preview.request.when")}
          </p>
          <p className="flex items-center justify-between gap-3">
            <span className="text-muted">{t("booking.total")}</span>
            <span>
              <span className="font-mono font-medium">360</span>{" "}
              <span className="text-muted">{t("common.currency")}</span>
            </span>
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-semibold">
          <span className="flex h-10 items-center justify-center rounded-field border border-line">
            {t("bookingDetail.actions.decline.button")}
          </span>
          <span className="flex h-10 items-center justify-center rounded-field bg-brand-600 text-on-brand">
            {t("bookingDetail.actions.accept.button")}
          </span>
        </div>
      </div>
    </figure>
  );
}
