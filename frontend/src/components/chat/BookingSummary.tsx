import { useTranslation } from "react-i18next";
import type { BookingStatus } from "../../lib/api/bookings";
import { formatDateTime } from "../../lib/format";
import { Icon } from "../ui/Icon";
import { StatusPill } from "../ui/StatusPill";

export type ChatBookingSummary = {
  scheduledAt: string;
  hours: number;
  status: BookingStatus;
};

export function BookingSummary({ scheduledAt, hours, status }: ChatBookingSummary) {
  const { t, i18n } = useTranslation();

  return (
    <div
      role="group"
      aria-label={t("chat.summary")}
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line bg-sand/50 px-4 py-2.5 text-sm sm:px-5"
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Icon name="calendar" className="h-4 w-4 text-muted" />
        <time dateTime={scheduledAt} className="truncate">
          {formatDateTime(scheduledAt, i18n.language)}
        </time>
      </span>
      <span className="flex items-center gap-1.5 text-muted">
        <Icon name="clock" className="h-4 w-4" />
        {t("booking.hoursCount", { count: hours })}
      </span>
      <span className="ms-auto">
        <StatusPill status={status} />
      </span>
    </div>
  );
}
