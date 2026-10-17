import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { AppNotification } from "../../lib/api/notifications";
import { formatRelative } from "../../lib/format";
import { describeNotification } from "../../lib/notifications/describe";
import { Icon } from "../ui/Icon";

/* One notification: icon, text, how long ago, and a dot while unread. The
   whole row is a link to what it's about; opening it marks it read. Used in
   the bell panel and on the /notifications page. */

type Props = {
  notification: AppNotification;
  onOpen: (notification: AppNotification) => void;
};

export function NotificationItem({ notification, onOpen }: Props) {
  const { t, i18n } = useTranslation();
  const { message, href, icon } = describeNotification(notification, t);
  const unread = notification.readAt === null;

  return (
    <Link
      to={href}
      onClick={() => onOpen(notification)}
      className={[
        "flex items-start gap-3 px-4 py-3 transition-colors hover:bg-sand/70",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500",
        unread ? "bg-brand-50/50" : "",
      ].join(" ")}
    >
      <span
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          unread ? "bg-brand-600 text-white" : "bg-sand text-muted"
        }`}
      >
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm [overflow-wrap:anywhere] ${unread ? "font-medium text-ink" : "text-muted"}`}>
          {message}
        </span>
        <time dateTime={notification.createdAt} className="mt-0.5 block text-xs text-muted">
          {formatRelative(notification.createdAt, i18n.language)}
        </time>
      </span>
      {/* The dot is colour only, so "unread" is also written for screen readers. */}
      {unread && (
        <>
          <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600" />
          <span className="sr-only">{t("notifications.unread")}</span>
        </>
      )}
    </Link>
  );
}
