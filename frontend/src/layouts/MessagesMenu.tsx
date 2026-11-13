import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { CountBadge } from "../components/ui/CountBadge";
import { Icon } from "../components/ui/Icon";
import { Sheet } from "../components/ui/Sheet";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../lib/auth/AuthProvider";
import { formatRelative } from "../lib/format";
import { useDismiss } from "../lib/hooks/useDismiss";
import type { Inbox } from "../lib/hooks/useInbox";
import { dropdownPanel, iconButton } from "./headerStyles";

const SHOWN = 8;

export function MessagesMenu({ inbox }: { inbox: Inbox }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { reload } = inbox;

  useDismiss(open, () => setOpen(false), [ref], trigger);

  useEffect(() => {
    if (open) reload();
  }, [open, reload]);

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
        <Icon name="chat" className="h-5 w-5" />
        <CountBadge count={inbox.waiting} max={9} className="absolute -end-0.5 -top-0.5" />
        <span className="sr-only">
          {inbox.waiting > 0 ? t("inbox.buttonUnread", { count: inbox.waiting }) : t("inbox.title")}
        </span>
      </button>

      {open && (
        <div id={panelId} className={`${dropdownPanel} w-[22rem]`}>
          <InboxContent inbox={inbox} onNavigate={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

export function InboxSheet({
  inbox,
  open,
  onClose,
  trigger,
}: {
  inbox: Inbox;
  open: boolean;
  onClose: () => void;
  trigger: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);
  const { reload } = inbox;

  useDismiss(open, onClose, [panel, trigger], trigger);

  useEffect(() => {
    if (open) reload();
  }, [open, reload]);

  return (
    <Sheet open={open} label={t("inbox.title")} panelRef={panel}>
      <InboxContent inbox={inbox} onNavigate={onClose} />
    </Sheet>
  );
}

export function InboxContent({ inbox, onNavigate }: { inbox: Inbox; onNavigate: () => void }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { items, failed } = inbox;

  return (
    <>
      <p className="border-b border-line px-4 py-3 text-sm font-semibold">{t("inbox.title")}</p>

      <div className="max-h-[22rem] min-h-0 flex-1 overflow-y-auto">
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
                    onClick={onNavigate}
                    className={[
                      "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sand/70",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus",
                      unread ? "bg-brand-50/50" : "",
                    ].join(" ")}
                  >
                    <Avatar name={otherUser.fullName} src={otherUser.avatarUrl} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span dir="auto" className={`truncate text-sm ${unread ? "font-semibold text-ink" : "font-medium"}`}>
                          {otherUser.fullName}
                        </span>
                        {lastMessage && (
                          <time dateTime={lastMessage.createdAt} className="shrink-0 text-xs text-muted">
                            {formatRelative(lastMessage.createdAt, i18n.language)}
                          </time>
                        )}
                      </span>
                      <span dir="auto" className={`block truncate text-sm ${unread ? "text-ink" : "text-muted"}`}>
                        {preview}
                      </span>
                    </span>
                    {unread && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[0.6875rem] font-semibold text-on-brand">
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
        onClick={onNavigate}
        className="block border-t border-line px-4 py-3 text-center text-sm font-medium text-brand-600 hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
      >
        {t(user?.role === "provider" ? "inbox.seeJobs" : "inbox.seeBookings")}
      </Link>
    </>
  );
}
