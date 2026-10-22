import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Icon } from "../components/ui/Icon";
import { Skeleton } from "../components/ui/Skeleton";
import { getConversations, type Conversation } from "../lib/api/chat";
import { useAuth } from "../lib/auth/AuthProvider";
import { formatRelative } from "../lib/format";
import { useNotifications } from "../lib/notifications/NotificationsProvider";

/* The 💬 button in the header: how many conversations wait for a reply, and
   a panel with each booking's chat (who, the last message, when). A row opens
   the booking, where the chat is. The list is loaded once for the badge, then
   again each time the server says a chat moved (chat.updated). */

const SHOWN = 8;

export function MessagesMenu() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { subscribeChat } = useNotifications();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);
  /* Several events in a row (send, then read): one request at a time, and
     one more after it if something happened meanwhile. */
  const loading = useRef(false);
  const again = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) {
      again.current = true;
      return;
    }
    loading.current = true;
    try {
      do {
        again.current = false;
        try {
          setItems((await getConversations()).conversations);
          setFailed(false);
        } catch {
          setFailed(true);
        }
      } while (again.current);
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    void load();
    return subscribeChat(() => void load());
  }, [load, subscribeChat]);

  /* Opening the panel shows the latest state. */
  useEffect(() => {
    if (open) void load();
  }, [open, load]);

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

  /* Conversations with something unread, not messages: like most messengers. */
  const waiting = items?.filter((c) => c.unreadCount > 0).length ?? 0;
  const badge = waiting > 9 ? "9+" : String(waiting);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-sand hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 group-data-[hero=true]/header:text-white group-data-[hero=true]/header:hover:bg-white/10 group-data-[hero=true]/header:hover:text-white"
      >
        <Icon name="chat" className="h-5 w-5" />
        {waiting > 0 && (
          <span
            aria-hidden="true"
            className="absolute -end-0.5 -top-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-danger px-1 text-[0.625rem] font-semibold text-white ring-2 ring-surface"
          >
            {badge}
          </span>
        )}
        <span className="sr-only">
          {waiting > 0 ? t("inbox.buttonUnread", { count: waiting }) : t("inbox.title")}
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="fixed inset-x-4 top-[4.25rem] overflow-hidden sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-3 sm:w-[22rem] rounded-card border border-line bg-surface shadow-xl"
        >
          <p className="border-b border-line px-4 py-3 text-sm font-semibold">{t("inbox.title")}</p>

          <div className="max-h-[22rem] overflow-y-auto">
            {items === null && !failed && (
              <div role="status" className="space-y-2 p-4">
                <span className="sr-only">{t("search.loading")}</span>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            )}
            {items === null && failed && <p className="p-4 text-center text-sm text-muted">{t("inbox.error")}</p>}
            {items?.length === 0 && (
              <div className="px-6 py-8 text-center">
                <p className="text-sm font-medium">{t("inbox.empty.title")}</p>
                <p className="mt-1 text-sm text-muted">{t("inbox.empty.text")}</p>
              </div>
            )}
            {items && items.length > 0 && (
              <ul className="divide-y divide-line">
                {items.slice(0, SHOWN).map((conversation) => {
                  const { lastMessage, otherUser, unreadCount } = conversation;
                  const unread = unreadCount > 0;
                  const preview = lastMessage
                    ? lastMessage.senderId === user?.id
                      ? t("inbox.fromYou", { text: lastMessage.body })
                      : lastMessage.body
                    : t("inbox.noMessage");
                  return (
                    <li key={conversation.bookingId}>
                      <Link
                        to={`/bookings/${conversation.bookingId}`}
                        onClick={() => setOpen(false)}
                        className={[
                          "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sand/70",
                          "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500",
                          unread ? "bg-brand-50/50" : "",
                        ].join(" ")}
                      >
                        <Avatar name={otherUser.fullName} src={otherUser.avatarUrl} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={`truncate text-sm ${unread ? "font-semibold text-ink" : "font-medium"}`}>
                              {otherUser.fullName}
                            </span>
                            {lastMessage && (
                              <time dateTime={lastMessage.createdAt} className="shrink-0 text-xs text-muted">
                                {formatRelative(lastMessage.createdAt, i18n.language)}
                              </time>
                            )}
                          </span>
                          <span className={`block truncate text-sm ${unread ? "text-ink" : "text-muted"}`}>
                            {preview}
                          </span>
                        </span>
                        {unread && (
                          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[0.6875rem] font-semibold text-white">
                            <span aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span>
                            <span className="sr-only">{t("inbox.unread", { count: unreadCount })}</span>
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Link
            to="/dashboard"
            onClick={() => setOpen(false)}
            className="block border-t border-line px-4 py-3 text-center text-sm font-medium text-brand-600 hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
          >
            {t("inbox.seeBookings")}
          </Link>
        </div>
      )}
    </div>
  );
}
