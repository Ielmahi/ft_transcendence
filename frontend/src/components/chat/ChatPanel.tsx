import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { getMessages, markConversationRead, MESSAGE_MAX, sendMessage, type ChatMessage } from "../../lib/api/chat";
import { ApiError } from "../../lib/api/errors";
import { formatDay, formatTime } from "../../lib/format";
import { connectChat } from "../../lib/ws/chat";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";

/* The conversation of one booking: history, live messages, and the box to
   write in. Messages arrive twice when you send (the POST answer and the
   socket), so every message is kept once, by id. */

type ChatPanelProps = {
  bookingId: string;
  meId: string;
  other: { fullName: string; avatarUrl: string | null };
  readOnly: boolean;
  /* The server said the chat closed meanwhile (job marked as done). */
  onClosed: () => void;
};

type LoadState = "loading" | "error" | "done";

/* Adds messages, drops the ones already there, keeps time order. */
function merge(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const known = new Set(current.map((m) => m.id));
  const added = incoming.filter((m) => !known.has(m.id));
  if (added.length === 0) return current;
  return [...current, ...added].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

/* How close to the bottom still counts as "reading the latest". */
const NEAR_BOTTOM_PX = 80;

export function ChatPanel({ bookingId, meId, other, readOnly, onClosed }: ChatPanelProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [attempt, setAttempt] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  /* What the next render should do with the scroll position. */
  const scrollIntent = useRef<{ kind: "bottom" } | { kind: "keep"; fromBottom: number } | null>(null);

  /* History: the latest page. */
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
        /* The conversation is open: the other person's messages are read. */
        void markConversationRead(bookingId);
      },
      () => current && setState("error"),
    );
    return () => {
      current = false;
    };
  }, [bookingId, attempt]);

  /* Live: new messages while the page is open. Follows the conversation
     only if the reader is already at the bottom, or wrote it. */
  useEffect(
    () =>
      connectChat(
        bookingId,
        (message) => {
          const box = scrollRef.current;
          const atBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
          if (atBottom || message.senderId === meId) scrollIntent.current = { kind: "bottom" };
          setMessages((list) => merge(list, [message]));
          /* Seen as it arrives, since the conversation is on screen. */
          if (message.senderId !== meId) void markConversationRead(bookingId);
        },
        /* Back after a drop: the latest page fills any gap (merge skips
           what we already have). */
        () => {
          getMessages(bookingId).then(
            (page) => setMessages((list) => merge(list, page.messages)),
            () => {},
          );
        },
      ),
    [bookingId, meId],
  );

  /* Applied after the DOM changed, before the browser paints: no jump. */
  useLayoutEffect(() => {
    const box = scrollRef.current;
    const intent = scrollIntent.current;
    if (!box || !intent) return;
    box.scrollTop = intent.kind === "bottom" ? box.scrollHeight : box.scrollHeight - intent.fromBottom;
    scrollIntent.current = null;
  }, [messages]);

  /* Older messages go on top; the reader stays on the message they were
     reading instead of being thrown to the top. */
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

  /* Two quick Enters must not send the message twice: the ref blocks the
     second at once, before the next render. */
  const inFlight = useRef(false);

  const send = useCallback(async () => {
    const body = text.trim();
    if (!body || inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    try {
      const { message } = await sendMessage(bookingId, body);
      scrollIntent.current = { kind: "bottom" };
      setMessages((list) => merge(list, [message]));
      setText("");
    } catch (error) {
      /* The text stays in the box, so nothing typed is lost. */
      if (error instanceof ApiError && error.code === "CHAT_CLOSED") {
        toast(t("chat.closedNow"), "info");
        onClosed();
      } else {
        toast(t("chat.sendFailed"), "error");
      }
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }, [bookingId, onClosed, t, text, toast]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  /* Enter sends, Shift+Enter makes a new line. Not while an input method is
     composing a character (Arabic or Chinese keyboards use Enter for that). */
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <section aria-labelledby="chat-title" className="overflow-hidden rounded-card border border-line bg-surface">
      <header className="flex items-center gap-3 border-b border-line px-5 py-4">
        <Avatar name={other.fullName} src={other.avatarUrl} size="sm" />
        <div className="min-w-0">
          <h2 id="chat-title" className="text-sm font-semibold">
            {t("chat.title")}
          </h2>
          <p dir="auto" className="truncate text-xs text-muted">
            {other.fullName}
          </p>
        </div>
      </header>

      {/* role="log": a screen reader reads new messages as they arrive,
          without moving the user's focus. */}
      <div
        ref={scrollRef}
        role="log"
        aria-label={t("chat.title")}
        aria-busy={state === "loading"}
        className="h-[26rem] overflow-y-auto px-5 py-4"
      >
        {state === "loading" && (
          <div className="space-y-3">
            <Skeleton className="h-10 w-2/3 rounded-card" />
            <Skeleton className="ms-auto h-10 w-1/2 rounded-card" />
            <Skeleton className="h-10 w-3/5 rounded-card" />
          </div>
        )}

        {state === "error" && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-muted">{t("chat.loadFailed")}</p>
            <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              {t("search.error.retry")}
            </Button>
          </div>
        )}

        {state === "done" && messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Icon name="chat" className="h-6 w-6" />
            </span>
            <p className="font-medium">{t("chat.empty.title")}</p>
            <p className="max-w-xs text-sm text-muted">{t("chat.empty.text", { name: other.fullName })}</p>
          </div>
        )}

        {state === "done" && messages.length > 0 && (
          <>
            {nextCursor && (
              <div className="mb-4 text-center">
                <Button variant="ghost" size="sm" disabled={loadingOlder} onClick={loadOlder}>
                  {loadingOlder ? t("chat.loadingOlder") : t("chat.loadOlder")}
                </Button>
              </div>
            )}
            <ol className="space-y-2">
              {messages.map((message, index) => {
                const mine = message.senderId === meId;
                const previous = messages[index - 1];
                const day = formatDay(message.createdAt, i18n.language);
                const newDay = !previous || formatDay(previous.createdAt, i18n.language) !== day;
                return (
                  <li key={message.id}>
                    {newDay && (
                      <p className="my-4 text-center text-xs font-medium text-muted">{day}</p>
                    )}
                    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={[
                          "max-w-[80%] rounded-2xl px-4 py-2",
                          mine ? "rounded-ee-md bg-brand-600 text-white" : "rounded-es-md bg-sand text-ink",
                        ].join(" ")}
                      >
                        <span className="sr-only">{mine ? t("chat.you") : other.fullName}: </span>
                        {/* dir="auto": an Arabic message reads right to left
                            even inside a French page, and the other way round.
                            overflow-wrap: anywhere breaks even one very long
                            word (a link, "aaaa…"), so it can't widen the page. */}
                        <p dir="auto" className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                          {message.body}
                        </p>
                        <p className={`mt-1 text-end text-[0.6875rem] ${mine ? "text-white/70" : "text-muted"}`}>
                          <time dateTime={message.createdAt}>{formatTime(message.createdAt, i18n.language)}</time>
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>

      {readOnly ? (
        <p className="border-t border-line bg-sand/60 px-5 py-3 text-center text-sm text-muted">{t("chat.readOnly")}</p>
      ) : (
        <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-line p-3">
          <label htmlFor="chat-composer" className="sr-only">
            {t("chat.placeholder", { name: other.fullName })}
          </label>
          <textarea
            id="chat-composer"
            rows={2}
            dir="auto"
            maxLength={MESSAGE_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("chat.placeholder", { name: other.fullName })}
            className="max-h-40 min-h-11 flex-1 resize-none rounded-field border border-line bg-surface px-3 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          />
          <Button type="submit" disabled={sending || !text.trim()} aria-label={t("chat.send")}>
            <Icon name="arrow" className="h-5 w-5" />
          </Button>
        </form>
      )}
      {!readOnly && text.length > MESSAGE_MAX - 200 && (
        <p className="px-4 pb-2 text-end text-xs text-muted">
          {text.length}/{MESSAGE_MAX}
        </p>
      )}
    </section>
  );
}
