import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { NotificationItem } from "../components/notifications/NotificationItem";
import { Button } from "../components/ui/Button";
import { CountBadge } from "../components/ui/CountBadge";
import { Icon } from "../components/ui/Icon";
import { Sheet } from "../components/ui/Sheet";
import { Skeleton } from "../components/ui/Skeleton";
import { getNotifications, type AppNotification } from "../lib/api/notifications";
import { useDismiss } from "../lib/hooks/useDismiss";
import { useMediaQuery } from "../lib/hooks/useMediaQuery";
import { useNotifications } from "../lib/notifications/NotificationsProvider";
import { dropdownPanel, iconButton } from "./headerStyles";

const PANEL_SIZE = 6;

export function NotificationBell() {
  const { t } = useTranslation();
  const { unread, subscribe, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const desktop = useMediaQuery("(min-width: 48rem)");

  useDismiss(open, () => setOpen(false), [ref, sheet], trigger);

  useEffect(() => {
    if (!open) return;
    let current = true;
    setFailed(false);
    getNotifications({ limit: PANEL_SIZE }).then(
      (page) => current && setItems(page.notifications),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [open, attempt]);

  useEffect(
    () =>
      subscribe((change) =>
        setItems((list) => {
          if (!list) return list;
          if (change.type === "deleted") return list.filter((n) => n.id !== change.id);
          return list.some((n) => n.id === change.notification.id)
            ? list
            : [change.notification, ...list].slice(0, PANEL_SIZE);
        }),
      ),
    [subscribe],
  );

  function onOpenItem(notification: AppNotification) {
    void markRead(notification);
    setOpen(false);
  }

  async function onMarkAll() {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await markAllRead();
      const now = new Date().toISOString();
      setItems((list) => list?.map((n) => (n.readAt ? n : { ...n, readAt: now })) ?? null);
    } catch {
    } finally {
      inFlight.current = false;
    }
  }

  const content = (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <p className="text-sm font-semibold">{t("notifications.title")}</p>
        {unread > 0 && (
          <button
            type="button"
            onClick={onMarkAll}
            className="rounded-field text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {t("notifications.markAll")}
          </button>
        )}
      </div>

      <div className="max-h-[22rem] min-h-0 flex-1 overflow-y-auto">
        {items === null && !failed && (
          <div role="status" className="space-y-2 p-4">
            <span className="sr-only">{t("search.loading")}</span>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}
        {failed && (
          <div role="alert" className="flex flex-col items-center gap-3 p-4 text-center">
            <p className="text-sm text-muted">{t("notifications.error")}</p>
            <Button type="button" variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              {t("notifications.retry")}
            </Button>
          </div>
        )}
        {items?.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted">{t("notifications.empty.all.title")}</p>
        )}
        {items && items.length > 0 && (
          <ul className="divide-y divide-line">
            {items.map((notification) => (
              <li key={notification.id}>
                <NotificationItem notification={notification} onOpen={onOpenItem} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link
        to="/notifications"
        onClick={() => setOpen(false)}
        className="block border-t border-line px-4 py-3 text-center text-sm font-medium text-brand-600 hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
      >
        {t("notifications.seeAll")}
      </Link>
    </>
  );

  return (
    <div ref={ref} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={iconButton}
      >
        <Icon name="bell" className="h-5 w-5" />
        <CountBadge count={unread} className="absolute -end-0.5 -top-0.5" />
        <span className="sr-only">
          {unread > 0 ? t("notifications.bellUnread", { count: unread }) : t("notifications.title")}
        </span>
      </button>

      {desktop ? (
        open && (
          <div id={panelId} className={`${dropdownPanel} w-[22rem]`}>
            {content}
          </div>
        )
      ) : (
        <Sheet open={open} label={t("notifications.title")} panelRef={sheet}>
          <div id={panelId} className="flex min-h-0 flex-1 flex-col">
            {content}
          </div>
        </Sheet>
      )}
    </div>
  );
}
