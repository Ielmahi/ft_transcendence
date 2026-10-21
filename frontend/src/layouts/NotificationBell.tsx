import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { NotificationItem } from "../components/notifications/NotificationItem";
import { Icon } from "../components/ui/Icon";
import { Skeleton } from "../components/ui/Skeleton";
import { getNotifications, type AppNotification } from "../lib/api/notifications";
import { useNotifications } from "../lib/notifications/NotificationsProvider";

/* The bell in the header: the unread count, and a panel with the latest
   notifications. A disclosure (button + panel), like the account menu. */

const PANEL_SIZE = 6;

export function NotificationBell() {
  const { t } = useTranslation();
  const { unread, subscribe, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);
  /* Blocks a second click on "Mark all as read" at once. */
  const inFlight = useRef(false);

  /* The latest ones, read each time the panel opens. */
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
  }, [open]);

  /* A new one while the panel is open goes on top; a deleted one goes. */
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

  /* Closes on a click outside or on Escape. */
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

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
      /* the count stays as it was; the next open shows the truth */
    } finally {
      inFlight.current = false;
    }
  }

  const badge = unread > 99 ? "99+" : String(unread);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-sand hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 group-data-[hero=true]/header:text-white group-data-[hero=true]/header:hover:bg-white/10 group-data-[hero=true]/header:hover:text-white"
      >
        <Icon name="bell" className="h-5 w-5" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -end-0.5 -top-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-danger px-1 text-[0.625rem] font-semibold text-white ring-2 ring-surface"
          >
            {badge}
          </span>
        )}
        <span className="sr-only">
          {unread > 0 ? t("notifications.bellUnread", { count: unread }) : t("notifications.title")}
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="fixed inset-x-4 top-[4.25rem] overflow-hidden sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-3 sm:w-[22rem] rounded-card border border-line bg-surface shadow-xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">{t("notifications.title")}</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={onMarkAll}
                className="rounded-field text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {t("notifications.markAll")}
              </button>
            )}
          </div>

          <div className="max-h-[22rem] overflow-y-auto">
            {items === null && !failed && (
              <div role="status" className="space-y-2 p-4">
                <span className="sr-only">{t("search.loading")}</span>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            )}
            {failed && <p className="p-4 text-center text-sm text-muted">{t("notifications.error")}</p>}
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
            className="block border-t border-line px-4 py-3 text-center text-sm font-medium text-brand-600 hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
          >
            {t("notifications.seeAll")}
          </Link>
        </div>
      )}
    </div>
  );
}
