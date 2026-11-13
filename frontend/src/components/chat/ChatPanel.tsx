import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import type { Role } from "../../lib/api/auth";
import { getMessages, markConversationRead, sendMessage, type ChatMessage } from "../../lib/api/chat";
import { ApiError } from "../../lib/api/errors";
import { getUser } from "../../lib/api/users";
import { formatDay, formatTime } from "../../lib/format";
import { useMediaQuery } from "../../lib/hooks/useMediaQuery";
import { useNotifications } from "../../lib/notifications/NotificationsProvider";
import { connectChat } from "../../lib/ws/chat";
import { Avatar } from "../ui/Avatar";
import { Bubble } from "../ui/Bubble";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { BookingSummary, type ChatBookingSummary } from "./BookingSummary";
import { ChatComposer } from "./ChatComposer";

type ChatPanelProps = {
  bookingId: string;
  meId: string;
  role: Role;
  other: { userId: string; fullName: string; avatarUrl: string | null };
  booking: ChatBookingSummary;
  readOnly: boolean;
  fullScreen?: boolean;
  onBack?: () => void;
  onClosed: () => void;
};

type LoadState = "loading" | "error" | "done";

type Pending = { localId: string; body: string; status: "sending" | "failed"; createdAt: string };

type Item = { key: string; senderId: string; body: string; createdAt: string; pending?: Pending };

function merge(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const known = new Set(current.map((m) => m.id));
  const added = incoming.filter((m) => !known.has(m.id));
  if (added.length === 0) return current;
  return [...current, ...added].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

const NEAR_BOTTOM_PX = 80;
const GROUP_GAP_MS = 5 * 60_000;

export function ChatPanel({
  bookingId,
  meId,
  role,
  other,
  booking,
  readOnly,
  fullScreen = false,
  onBack,
  onClosed,
}: ChatPanelProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { presenceVersion } = useNotifications();
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const titleId = useId();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [attempt, setAttempt] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [unseen, setUnseen] = useState(0);
  const [online, setOnline] = useState<boolean | undefined>(undefined);

  const scrollRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const scrollIntent = useRef<{ kind: "bottom" } | { kind: "keep"; fromBottom: number } | null>(null);
  const localSeq = useRef(0);
  const onBackRef = useRef(onBack);

  useEffect(() => {
    onBackRef.current = onBack;
  }, [onBack]);

  useEffect(() => {
    let current = true;
    setState("loading");
    getMessages(bookingId).then(
      (page) => {
        if (!current) return;
        scrollIntent.current = { kind: "bottom" };
        setMessages((list) => merge(list, page.messages));
        setNextCursor(page.nextCursor);
        setState("done");
        void markConversationRead(bookingId);
      },
      () => current && setState("error"),
    );
    return () => {
      current = false;
    };
  }, [bookingId, attempt]);

  useEffect(
    () =>
      connectChat(
        bookingId,
        (message) => {
          const box = scrollRef.current;
          const atBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
          const mine = message.senderId === meId;
          if (atBottom || mine) scrollIntent.current = { kind: "bottom" };
          else setUnseen((count) => count + 1);
          if (mine) {
            setPending((list) => {
              const index = list.findIndex((p) => p.status === "sending" && p.body === message.body);
              return index < 0 ? list : list.filter((_, i) => i !== index);
            });
          }
          setMessages((list) => merge(list, [message]));
          if (!mine) void markConversationRead(bookingId);
        },
        () => {
          getMessages(bookingId).then(
            (page) => setMessages((list) => merge(list, page.messages)),
            () => {},
          );
        },
      ),
    [bookingId, meId],
  );

  useEffect(() => {
    let current = true;
    getUser(other.userId).then(
      (user) => current && setOnline(user.isOnline),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [other.userId, presenceVersion]);

  useLayoutEffect(() => {
    const box = scrollRef.current;
    const intent = scrollIntent.current;
    if (!box || !intent) return;
    box.scrollTop = intent.kind === "bottom" ? box.scrollHeight : box.scrollHeight - intent.fromBottom;
    scrollIntent.current = null;
  }, [messages, pending]);

  useEffect(() => {
    if (!fullScreen) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    backRef.current?.focus();
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onBackRef.current?.();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      root.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [fullScreen]);

  async function loadOlder() {
    if (!nextCursor) return;
    setLoadingOlder(true);
    try {
      const page = await getMessages(bookingId, { cursor: nextCursor });
      const box = scrollRef.current;
      if (box) scrollIntent.current = { kind: "keep", fromBottom: box.scrollHeight - box.scrollTop };
      setMessages((list) => merge(list, page.messages));
      setNextCursor(page.nextCursor);
    } catch {
      toast(t("chat.loadFailed"), "error");
    } finally {
      setLoadingOlder(false);
    }
  }

  const deliver = useCallback(
    async (localId: string, body: string) => {
      setPending((list) => list.map((p) => (p.localId === localId ? { ...p, status: "sending" } : p)));
      try {
        const { message } = await sendMessage(bookingId, body);
        scrollIntent.current = { kind: "bottom" };
        setPending((list) => list.filter((p) => p.localId !== localId));
        setMessages((list) => merge(list, [message]));
      } catch (error) {
        if (error instanceof ApiError && error.code === "CHAT_CLOSED") {
          setPending((list) => list.filter((p) => p.localId !== localId));
          toast(t("chat.closedNow"), "info");
          onClosed();
        } else {
          setPending((list) => list.map((p) => (p.localId === localId ? { ...p, status: "failed" } : p)));
        }
      }
    },
    [bookingId, onClosed, t, toast],
  );

  function send() {
    const body = text.trim();
    if (!body) return;
    localSeq.current += 1;
    const localId = `local-${localSeq.current}`;
    scrollIntent.current = { kind: "bottom" };
    setPending((list) => [...list, { localId, body, status: "sending", createdAt: new Date().toISOString() }]);
    setText("");
    void deliver(localId, body);
  }

  function onScroll() {
    const box = scrollRef.current;
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX) setUnseen(0);
  }

  function jumpToLatest() {
    const box = scrollRef.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
    setUnseen(0);
  }

  const items: Item[] = [
    ...messages.map((m) => ({ key: m.id, senderId: m.senderId, body: m.body, createdAt: m.createdAt })),
    ...pending.map((p) => ({ key: p.localId, senderId: meId, body: p.body, createdAt: p.createdAt, pending: p })),
  ];

  const language = i18n.language;

  function sameGroup(a: Item | undefined, b: Item | undefined): boolean {
    if (!a || !b || a.pending || b.pending || a.senderId !== b.senderId) return false;
    if (Date.parse(b.createdAt) - Date.parse(a.createdAt) > GROUP_GAP_MS) return false;
    return formatDay(a.createdAt, language) === formatDay(b.createdAt, language);
  }

  const replies = t(`chat.quick.${role}`, { returnObjects: true });
  const quickReplies = Array.isArray(replies) ? (replies as string[]) : [];

  if (readOnly && !fullScreen && state === "done" && items.length === 0) return null;

  const panel = (
    <section
      aria-labelledby={titleId}
      {...(fullScreen ? { role: "dialog", "aria-modal": true } : {})}
      className={
        fullScreen
          ? "fixed inset-0 z-50 flex flex-col bg-surface"
          : "flex h-[36rem] flex-col overflow-hidden rounded-card border border-line bg-surface"
      }
    >
      <header className="flex items-center gap-3 border-b border-line px-3 py-3 sm:px-5">
        {fullScreen && (
          <button
            ref={backRef}
            type="button"
            onClick={() => onBackRef.current?.()}
            aria-label={t("chat.back")}
            title={t("chat.back")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Icon name="arrowBack" className="h-5 w-5" />
          </button>
        )}
        <Avatar name={other.fullName} src={other.avatarUrl} size="sm" online={online} />
        <div className="min-w-0">
          <h2 id={titleId} dir="auto" className="truncate font-semibold leading-tight">
            {other.fullName}
          </h2>
          <p aria-hidden={online !== undefined} className="text-xs text-muted">
            {online === undefined ? t("chat.title") : online ? <span className="text-ok">{t("common.online")}</span> : t("common.offline")}
          </p>
        </div>
      </header>

      <BookingSummary {...booking} />

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          role="log"
          aria-label={t("chat.title")}
          aria-busy={state === "loading"}
          onScroll={onScroll}
          className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
        >
          {state === "loading" && (
            <div className="space-y-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="ms-auto h-10 w-1/2" />
              <Skeleton className="h-14 w-3/5" />
              <Skeleton className="ms-auto h-10 w-2/5" />
            </div>
          )}

          {state === "error" && (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
                <Icon name="alert" className="h-6 w-6" />
              </span>
              <p className="text-sm text-muted">{t("chat.loadFailed")}</p>
              <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                <Icon name="refresh" className="h-4 w-4" />
                {t("search.error.retry")}
              </Button>
            </div>
          )}

          {state === "done" && items.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <Icon name="chat" className="h-6 w-6" />
              </span>
              <p className="font-medium">{t("chat.empty.title")}</p>
              <p className="max-w-xs text-sm text-muted">{t("chat.empty.text", { name: other.fullName })}</p>
            </div>
          )}

          {state === "done" && items.length > 0 && (
            <>
              {nextCursor && (
                <div className="mb-4 text-center">
                  <Button variant="ghost" size="sm" disabled={loadingOlder} onClick={loadOlder}>
                    {loadingOlder ? t("chat.loadingOlder") : t("chat.loadOlder")}
                  </Button>
                </div>
              )}
              <ol>
                {items.map((item, index) => {
                  const previous = items[index - 1];
                  const mine = item.senderId === meId;
                  const day = formatDay(item.createdAt, language);
                  const newDay = !previous || formatDay(previous.createdAt, language) !== day;
                  const starts = !sameGroup(previous, item);
                  const ends = !sameGroup(item, items[index + 1]);
                  const time = formatTime(item.createdAt, language);
                  const failed = item.pending?.status === "failed";

                  return (
                    <li key={item.key} className={index === 0 ? "" : starts ? "mt-4" : "mt-1"}>
                      {newDay && (
                        <div className="mb-4 flex justify-center">
                          <span className="rounded-full bg-sand px-3 py-1 text-xs font-medium text-muted">{day}</span>
                        </div>
                      )}

                      <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                        {starts && !mine && (
                          <p className="mb-1 flex items-center gap-1.5 px-3.5 text-xs text-muted">
                            <span dir="auto" className="font-medium text-ink">
                              {other.fullName}
                            </span>
                            <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-muted/40" />
                            <time dateTime={item.createdAt} className="tabular-nums">
                              {time}
                            </time>
                          </p>
                        )}

                        <div className="max-w-[85%] sm:max-w-[75%]">
                          <Bubble variant={mine ? "brand" : "muted"} tail={ends} failed={failed}>
                            <span className="sr-only">{mine ? t("chat.you") : other.fullName}: </span>
                            <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                              {item.body}
                            </p>
                          </Bubble>
                        </div>

                        {item.pending?.status === "sending" && (
                          <p className="mt-1 px-3.5 text-xs text-muted">{t("chat.sending")}</p>
                        )}
                        {item.pending && failed && (
                          <button
                            type="button"
                            onClick={() => item.pending && void deliver(item.pending.localId, item.pending.body)}
                            className="mt-1 flex items-center gap-1 rounded-sm px-3.5 text-xs font-medium text-danger hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                          >
                            <Icon name="alert" className="h-3.5 w-3.5" />
                            {t("chat.notSent")} {t("chat.retry")}
                          </button>
                        )}
                        {mine && !item.pending && ends && (
                          <p className="mt-1 px-3.5 text-xs text-muted">
                            <time dateTime={item.createdAt} className="tabular-nums">
                              {time}
                            </time>
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>

        {unseen > 0 && (
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute inset-x-0 bottom-3 mx-auto flex w-fit items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-medium text-surface shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <Icon name="chevronDown" className="h-4 w-4" />
            {t("chat.newMessages", { count: unseen })}
          </button>
        )}
      </div>

      {readOnly ? (
        <p className="border-t border-line bg-sand/60 px-5 py-3 text-center text-sm text-muted">{t("chat.readOnly")}</p>
      ) : (
        <ChatComposer
          value={text}
          onChange={setText}
          onSend={send}
          placeholder={t("chat.placeholder", { name: other.fullName })}
          quickReplies={quickReplies}
        />
      )}
    </section>
  );

  return fullScreen ? createPortal(panel, document.body) : panel;
}
