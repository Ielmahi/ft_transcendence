import { useTranslation } from "react-i18next";
import type { BookingStatus } from "../../lib/api/bookings";

/* Re-exported so screens can import the pill and the status type together. */
export type { BookingStatus };

type StatusPillProps = {
  status: BookingStatus;
};

const styles: Record<BookingStatus, string> = {
  requested: "bg-clay-50 text-clay-600 border-clay-500/30",
  accepted: "bg-brand-50 text-brand-600 border-brand-500/30",
  declined: "bg-sand text-muted border-line",
  completed: "bg-brand-50 text-ok border-ok/30",
  cancelled: "bg-sand text-danger border-danger/30",
};

export function StatusPill({ status }: StatusPillProps) {
  const { t } = useTranslation();

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {t(`status.${status}`)}
    </span>
  );
}
