import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { NotificationItem } from "../components/notifications/NotificationItem";
import { Button } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { Tabs } from "../components/ui/Tabs";
import { useToast } from "../components/ui/Toast";
import { getNotifications, type AppNotification } from "../lib/api/notifications";
import { useNotifications } from "../lib/notifications/NotificationsProvider";
import { usePageTitle } from "../lib/hooks/usePageTitle";

/* /notifications: everything that happened (bookings, messages, reviews,
   friends), newest first, with an Unread tab. The tab lives in the URL. */

type Filter = "all" | "unread";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; items: AppNotification[]; nextCursor: string | null };

export function Notifications() {
  const { t } = useTranslation();
  const toast = useToast();
  const { unread, subscribe, markRead, markAllRead } = useNotifications();
  const [params, setParams] = useSearchParams();
  const filter: Filter = params.get("filter") === "unread" ? "unread" : "all";

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  /* Blocks a second click at once (disabled only applies at the next render). */
  const inFlight = useRef(false);
  usePageTitle(t("notifications.title"));

  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    getNotifications({ unread: filter === "unread" }).then(
      (page) => current && setState({ status: "done", items: page.notifications, nextCursor: page.nextCursor }),
      () => current && setState({ status: "error" }),
    );
    return () => {
      current = false;
    };
  }, [filter, attempt]);

  /* New ones arrive on top while the page is open (both tabs: new = unread);
     a deleted one (cancelled friend request) disappears. */
  useEffect(
    () =>
      subscribe((change) =>
        setState((s) => {
          if (s.status !== "done") return s;
          if (change.type === "deleted") return { ...s, items: s.items.filter((n) => n.id !== change.id) };
          return s.items.some((n) => n.id === change.notification.id)
            ? s
            : { ...s, items: [change.notification, ...s.items] };
        }),
      ),
    [subscribe],
  );

  const onOpen = useCallback(
    (notification: AppNotification) => {
      void markRead(notification);
    },
    [markRead],
  );

  async function loadMore() {
    if (state.status !== "done" || !state.nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await getNotifications({ cursor: state.nextCursor, unread: filter === "unread" });
      setState((s) =>
        s.status === "done"
          ? {
              status: "done",
              items: [...s.items, ...page.notifications.filter((n) => !s.items.some((m) => m.id === n.id))],
              nextCursor: page.nextCursor,
            }
          : s,
      );
    } catch {
      toast(t("notifications.error"), "error");
    } finally {
      setLoadingMore(false);
    }
  }

  async function onMarkAll() {
    if (inFlight.current) return;
    inFlight.current = true;
    setMarkingAll(true);
    try {
      await markAllRead();
      const now = new Date().toISOString();
      /* In Unread, they're all gone; in All, they just lose their dot. */
      setState((s) =>
        s.status === "done"
          ? filter === "unread"
            ? { status: "done", items: [], nextCursor: null }
            : { ...s, items: s.items.map((n) => (n.readAt ? n : { ...n, readAt: now })) }
          : s,
      );
      toast(t("notifications.allRead"), "success");
    } catch {
      toast(t("notifications.error"), "error");
    } finally {
      inFlight.current = false;
      setMarkingAll(false);
    }
  }

  const items = [
    { id: "all" as const, label: t("notifications.tabs.all") },
    { id: "unread" as const, label: t("notifications.tabs.unread"), count: unread },
  ];

  return (
    <Container className="py-10">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">{t("notifications.title")}</h1>
            <p className="mt-2 text-muted">{t("notifications.subtitle")}</p>
          </div>
          {unread > 0 && (
            <Button variant="secondary" size="sm" disabled={markingAll} onClick={onMarkAll}>
              {markingAll ? t("bookingDetail.actions.running") : t("notifications.markAll")}
            </Button>
          )}
        </div>

        <div className="mt-8">
          <Tabs items={items} value={filter} onChange={(next) => setParams(next === "all" ? {} : { filter: next })}>
            {state.status === "loading" && (
              <div role="status" className="space-y-3">
                <span className="sr-only">{t("search.loading")}</span>
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-card" />
                ))}
              </div>
            )}

            {state.status === "error" && (
              <EmptyState
                icon="close"
                title={t("search.error.title")}
                message={t("notifications.error")}
                action={
                  <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                    {t("search.error.retry")}
                  </Button>
                }
              />
            )}

            {state.status === "done" && state.items.length === 0 && (
              <EmptyState
                icon="bell"
                title={t(`notifications.empty.${filter}.title`)}
                message={t(`notifications.empty.${filter}.text`)}
              />
            )}

            {state.status === "done" && state.items.length > 0 && (
              <>
                <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                  {state.items.map((notification) => (
                    <li key={notification.id}>
                      <NotificationItem notification={notification} onOpen={onOpen} />
                    </li>
                  ))}
                </ul>
                {state.nextCursor && (
                  <div className="mt-6 text-center">
                    <Button variant="secondary" size="sm" disabled={loadingMore} onClick={loadMore}>
                      {loadingMore ? t("chat.loadingOlder") : t("notifications.loadMore")}
                    </Button>
                  </div>
                )}
              </>
            )}
          </Tabs>
        </div>
      </div>
    </Container>
  );
}
