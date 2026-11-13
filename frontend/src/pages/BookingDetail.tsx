import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { ChatPanel } from "../components/chat/ChatPanel";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Modal } from "../components/ui/Modal";
import { Rating } from "../components/ui/Rating";
import { Reveal } from "../components/ui/Reveal";
import { Skeleton } from "../components/ui/Skeleton";
import { StatusPill } from "../components/ui/StatusPill";
import { useToast } from "../components/ui/Toast";
import type { Role } from "../lib/api/auth";
import {
  getBooking,
  runBookingAction,
  type Booking,
  type BookingAction,
  type BookingDetail as Detail,
  type BookingReview,
  type BookingStatus,
  type BookingTransition,
} from "../lib/api/bookings";
import { isNotFound } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthProvider";
import { formatDate, formatDateTime } from "../lib/format";
import { useMediaQuery } from "../lib/hooks/useMediaQuery";
import { usePageTitle } from "../lib/hooks/usePageTitle";
import { bookingIdOf } from "../lib/notifications/describe";
import { useNotifications } from "../lib/notifications/NotificationsProvider";

type State =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "done"; detail: Detail };

function arrivedFromForm(state: unknown): boolean {
  return typeof state === "object" && state !== null && "justSent" in state;
}

function openedChatHere(state: unknown): boolean {
  return typeof state === "object" && state !== null && "chatOpened" in state;
}

export function BookingDetail() {
  const { id = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery("(min-width: 64rem)");
  const { t, i18n } = useTranslation();
  const locale = i18n.language as "fr" | "ar" | "en";
  const { user } = useAuth();

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const { subscribe } = useNotifications();
  usePageTitle(
    state.status === "done"
      ? t(state.detail.as === "customer" ? "bookingDetail.title" : "bookingDetail.titleProvider", {
          name:
            state.detail.as === "customer"
              ? state.detail.booking.provider.fullName
              : state.detail.booking.customer.fullName,
        })
      : t("nav.myBookings"),
  );

  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    getBooking(id, locale).then(
      (detail) => current && setState({ status: "done", detail }),
      (error) => current && setState({ status: isNotFound(error) ? "notFound" : "error" }),
    );
    return () => {
      current = false;
    };
  }, [id, locale, attempt]);

  useEffect(
    () =>
      subscribe((change) => {
        if (change.type !== "created" || bookingIdOf(change.notification) !== id) return;
        getBooking(id, locale).then(
          (detail) => setState({ status: "done", detail }),
          () => {},
        );
      }),
    [subscribe, id, locale],
  );

  if (state.status === "loading") {
    return (
      <Container className="py-10">
        <div role="status" className="space-y-8">
          <span className="sr-only">{t("search.loading")}</span>
          <Skeleton className="h-10 w-72" />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[1fr_22rem]">
            <Skeleton className="h-[28rem] w-full rounded-card" />
            <Skeleton className="h-64 w-full rounded-card" />
          </div>
        </div>
      </Container>
    );
  }

  if (state.status === "notFound") {
    return (
      <Container className="py-20">
        <EmptyState
          icon="calendar"
          title={t("bookingDetail.notFound.title")}
          message={t("bookingDetail.notFound.message")}
          action={
            <Link to="/cleaners" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {t("common.seeAll")}
            </Link>
          }
        />
      </Container>
    );
  }

  if (state.status === "error") {
    return (
      <Container className="py-20">
        <EmptyState
          icon="close"
          title={t("search.error.title")}
          message={t("search.error.message")}
          action={
            <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              {t("search.error.retry")}
            </Button>
          }
        />
      </Container>
    );
  }

  const { booking, as, allowedActions, review } = state.detail;
  const name = as === "customer" ? booking.provider.fullName : booking.customer.fullName;
  const justSent = as === "customer" && arrivedFromForm(location.state) && booking.status === "requested";
  const chatOpen = booking.status === "accepted" || booking.status === "completed" || booking.status === "cancelled";
  const other = as === "customer" ? booking.provider : booking.customer;
  const refresh = () => getBooking(id, locale).then((detail) => setState({ status: "done", detail }));
  const chatFull = !isDesktop && new URLSearchParams(location.search).get("chat") === "1";
  const openChat = () => {
    const previous = typeof location.state === "object" && location.state !== null ? location.state : {};
    navigate({ search: "?chat=1" }, { state: { ...previous, chatOpened: true } });
  };
  const closeChat = () => {
    if (openedChatHere(location.state)) navigate(-1);
    else navigate({ search: "" }, { replace: true, state: location.state });
  };

  return (
    <Container className="py-10">
      {justSent && (
        <Reveal>
          <div
            role="status"
            className="mb-8 flex items-start gap-3 rounded-card border border-brand-500/30 bg-brand-50 p-4 sm:items-center"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-on-brand">
              <Icon name="check" className="h-5 w-5" />
            </span>
            <div className="min-w-0 break-words">
              <p className="font-semibold text-brand-700">{t("bookingDetail.sent.title", { name })}</p>
              <p className="text-sm text-brand-700/80">{t("bookingDetail.sent.message", { name })}</p>
            </div>
          </div>
        </Reveal>
      )}

      <Reveal>
        <div className="flex flex-wrap items-center gap-3">
          <h1 dir="auto" className="min-w-0 break-words font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {t(as === "customer" ? "bookingDetail.title" : "bookingDetail.titleProvider", { name })}
          </h1>
          <StatusPill status={booking.status} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {t("bookingDetail.reference", {
            id: booking.id.slice(0, 8).toUpperCase(),
            date: formatDate(booking.createdAt, i18n.language),
          })}
        </p>
      </Reveal>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-8">
          <Reveal>
            <section className="rounded-card border border-line bg-surface p-6">
              <h2 className="text-sm font-semibold">{t("bookingDetail.progress")}</h2>
              <div className="mt-6">
                <Progress booking={booking} as={as} name={name} reviewed={review !== null} />
              </div>
            </section>
          </Reveal>

          {chatOpen && user && (isDesktop || chatFull) && (
            <Reveal delay={0.05}>
              <ChatPanel
                key={booking.id}
                bookingId={booking.id}
                meId={user.id}
                role={as}
                other={{ userId: as === "customer" ? booking.provider.userId : booking.customer.id, fullName: other.fullName, avatarUrl: other.avatarUrl }}
                booking={{ scheduledAt: booking.scheduledAt, hours: booking.hours, status: booking.status }}
                readOnly={booking.status !== "accepted"}
                fullScreen={chatFull}
                onBack={closeChat}
                onClosed={refresh}
              />
            </Reveal>
          )}

          {chatOpen && user && !isDesktop && !chatFull && (
            <Reveal delay={0.05}>
              <ChatLauncher name={other.fullName} avatarUrl={other.avatarUrl} onOpen={openChat} />
            </Reveal>
          )}

          {review && (
            <Reveal delay={0.05}>
              <ReviewCard review={review} as={as} name={booking.customer.fullName} />
            </Reveal>
          )}

          <Reveal delay={0.05}>
            <BookingDetails booking={booking} as={as} />
          </Reveal>
        </div>

        <aside className="h-fit lg:sticky lg:top-24">
          <Reveal delay={0.1}>
            <Actions
              booking={booking}
              as={as}
              allowedActions={allowedActions}
              onChanged={refresh}
            />
          </Reveal>
        </aside>
      </div>
    </Container>
  );
}

type Step = "sent" | "response" | "cleaning" | "pay";
type StepState = "done" | "current" | "upcoming";

const STEPS: Step[] = ["sent", "response", "cleaning", "pay"];

const CURRENT_STEP: Partial<Record<BookingStatus, number>> = {
  requested: 1,
  accepted: 2,
  completed: 3,
};

function Progress({
  booking,
  as,
  name,
  reviewed,
}: {
  booking: Booking;
  as: Role;
  name: string;
  reviewed: boolean;
}) {
  const { t, i18n } = useTranslation();
  const finished = booking.status === "completed" && (as === "provider" || reviewed);
  const current = finished ? STEPS.length : CURRENT_STEP[booking.status];
  const steps = as === "customer" ? "bookingDetail.steps" : "bookingDetail.stepsProvider";

  if (current === undefined) {
    return (
      <div className="rounded-field bg-sand p-4">
        <p className="font-medium">{t(`bookingDetail.closed.${as}.${booking.status}`, { name })}</p>
        {as === "customer" ? (
          <>
            <p className="mt-1 text-sm text-muted">{t("bookingDetail.closed.message")}</p>
            <Link to="/cleaners" className={`mt-4 ${buttonClasses({ size: "sm" })}`}>
              {t("bookingDetail.findAnother")}
            </Link>
          </>
        ) : (
          <Link to="/dashboard" className={`mt-4 ${buttonClasses({ size: "sm", variant: "secondary" })}`}>
            {t("bookingDetail.backToJobs")}
          </Link>
        )}
      </div>
    );
  }

  const texts: Record<Step, string> = {
    sent: formatDateTime(booking.createdAt, i18n.language),
    response: t(`${steps}.responseText`, { name }),
    cleaning: formatDateTime(booking.scheduledAt, i18n.language),
    pay: t(`${steps}.payText`, { name }),
  };

  return (
    <ol>
      {STEPS.map((step, index) => {
        const stepState: StepState = index < current ? "done" : index === current ? "current" : "upcoming";
        const isLast = index === STEPS.length - 1;

        return (
          <li
            key={step}
            aria-current={stepState === "current" ? "step" : undefined}
            className="relative flex gap-4 pb-8 last:pb-0"
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute start-[0.9375rem] top-9 bottom-1 w-0.5 rounded-full ${
                  index < current ? "bg-brand-600" : "bg-line"
                }`}
              />
            )}
            <StepDot state={stepState} />
            <div className="pt-1">
              <p className={stepState === "upcoming" ? "font-medium text-muted" : "font-medium"}>
                {t(`${steps}.${step}`, { name })}
                <span className="sr-only"> — {t(`bookingDetail.stepState.${stepState}`)}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{texts[step]}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StepDot({ state }: { state: StepState }) {
  if (state === "done") {
    return (
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-on-brand">
        <Icon name="check" className="h-4 w-4" />
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-brand-600 bg-surface">
        <span className="absolute inset-0 animate-ping rounded-full bg-brand-500/30" />
        <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
      </span>
    );
  }
  return <span className="relative h-8 w-8 shrink-0 rounded-full border-2 border-line bg-surface" />;
}

function ReviewCard({ review, as, name }: { review: BookingReview; as: Role; name: string }) {
  const { t, i18n } = useTranslation();
  return (
    <section className="rounded-card border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">
          {t(as === "customer" ? "bookingDetail.yourReview" : "bookingDetail.clientReview", { name })}
        </h2>
        <span className="text-xs text-muted">{formatDate(review.createdAt, i18n.language)}</span>
      </div>
      <div className="mt-3">
        <Rating value={review.rating} />
      </div>
      {review.comment && (
        <p dir="auto" className="mt-3 whitespace-pre-line text-sm [overflow-wrap:anywhere]">
          {review.comment}
        </p>
      )}
    </section>
  );
}

function BookingDetails({ booking, as }: { booking: Booking; as: Role }) {
  const { t, i18n } = useTranslation();

  return (
    <section className="rounded-card border border-line bg-surface p-6">
      <h2 className="text-sm font-semibold">{t("bookingDetail.details")}</h2>
      <dl className="mt-4 divide-y divide-line text-sm">
        <Row label={t("booking.when")}>{formatDateTime(booking.scheduledAt, i18n.language)}</Row>
        <Row label={t("booking.address")}>
          <span dir="auto" className="[overflow-wrap:anywhere]">
            {booking.address}
          </span>
        </Row>
        <Row label={t("booking.duration")}>{t("booking.hoursCount", { count: booking.hours })}</Row>
        {booking.notes && (
          <Row label={t("bookingDetail.notes")}>
            <span dir="auto" className="whitespace-pre-line [overflow-wrap:anywhere]">
              {booking.notes}
            </span>
          </Row>
        )}
        <div className="flex items-baseline justify-between gap-4 pt-4">
          <dt className="font-medium">{t("booking.estimatedTotal")}</dt>
          <dd className="text-2xl font-semibold tracking-tight">
            {booking.price} {t("common.currency")}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted">
        {t(as === "customer" ? "booking.priceNote" : "booking.priceNoteProvider")}
      </p>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const NEEDS_CONFIRM: BookingTransition[] = ["decline", "complete", "cancel"];

const ACTION_ORDER: BookingTransition[] = ["accept", "complete", "decline", "cancel"];

function Actions({
  booking,
  as,
  allowedActions,
  onChanged,
}: {
  booking: Booking;
  as: Role;
  allowedActions: BookingAction[];
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const hintId = useId();
  const [confirming, setConfirming] = useState<BookingTransition | null>(null);
  const [running, setRunning] = useState<BookingTransition | null>(null);

  const other = as === "customer" ? booking.provider : booking.customer;
  const name = other.fullName;
  const open = booking.status === "requested" || booking.status === "accepted";
  const actions = ACTION_ORDER.filter((a) => allowedActions.includes(a));

  const inFlight = useRef(false);

  async function run(action: BookingTransition) {
    if (inFlight.current) return;
    inFlight.current = true;
    setRunning(action);
    try {
      await runBookingAction(booking.id, action);
      setConfirming(null);
      toast(t(`bookingDetail.actions.${action}.done`), "success");
      onChanged();
    } catch {
      toast(t("bookingDetail.actions.failed"), "error");
    } finally {
      inFlight.current = false;
      setRunning(null);
    }
  }

  return (
    <div className="rounded-card border border-line bg-surface p-6">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        {t(as === "customer" ? "bookingDetail.yourCleaner" : "bookingDetail.yourClient")}
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Avatar name={name} src={other.avatarUrl} size="md" />
        <div className="min-w-0 flex-1">
          <p dir="auto" className="break-words font-semibold">
            {name}
          </p>
          {as === "customer" && (
            <p className="flex items-center gap-1 text-sm text-muted">
              <Icon name="pin" className="h-4 w-4" />
              <span dir="auto">{booking.provider.city}</span>
            </p>
          )}
        </div>
      </div>
      <Link
        to={as === "customer" ? `/cleaners/${booking.provider.id}` : `/users/${booking.customer.id}`}
        className="mt-3 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        {t("common.viewProfile")}
      </Link>

      {allowedActions.includes("review") && (
        <div className="mt-6 space-y-2 border-t border-line pt-6">
          <Link to={`/bookings/${booking.id}/review`} className={buttonClasses({ fullWidth: true })}>
            <Icon name="star" className="h-5 w-5" />
            {t("bookingDetail.leaveReview")}
          </Link>
          <p className="text-center text-xs text-muted">{t("bookingDetail.leaveReviewHint", { name })}</p>
        </div>
      )}

      {open && (
        <div className="mt-6 space-y-3 border-t border-line pt-6">
          <Button
            fullWidth
            variant={actions.length > 0 && as === "provider" ? "secondary" : "primary"}
            disabled={booking.status !== "accepted"}
            aria-describedby={booking.status === "requested" ? hintId : undefined}
            onClick={() => {
              const composer = document.getElementById("chat-composer");
              composer?.scrollIntoView({ behavior: "smooth", block: "center" });
              composer?.focus({ preventScroll: true });
            }}
          >
            <Icon name="chat" className="h-5 w-5" />
            {t("bookingDetail.message")}
          </Button>
          {booking.status === "requested" && (
            <p id={hintId} className="text-center text-xs text-muted">
              {t(as === "customer" ? "bookingDetail.messageHint" : "bookingDetail.messageHintProvider", { name })}
            </p>
          )}

          {actions.map((action) => (
            <Button
              key={action}
              fullWidth
              variant={action === "accept" || action === "complete" ? "primary" : "secondary"}
              disabled={running !== null}
              onClick={() => (NEEDS_CONFIRM.includes(action) ? setConfirming(action) : run(action))}
            >
              {running === action ? t("bookingDetail.actions.running") : t(`bookingDetail.actions.${action}.button`)}
            </Button>
          ))}
        </div>
      )}

      <Modal
        open={confirming !== null}
        onClose={() => running === null && setConfirming(null)}
        title={confirming ? t(`bookingDetail.actions.${confirming}.title`) : ""}
        footer={
          confirming && (
            <>
              <Button variant="secondary" onClick={() => setConfirming(null)} disabled={running !== null}>
                {t("bookingDetail.actions.keep")}
              </Button>
              <Button
                variant={confirming === "complete" ? "primary" : "danger"}
                onClick={() => run(confirming)}
                disabled={running !== null}
              >
                {running ? t("bookingDetail.actions.running") : t(`bookingDetail.actions.${confirming}.confirm`)}
              </Button>
            </>
          )
        }
      >
        {confirming && t(`bookingDetail.actions.${confirming}.message`, { name })}
      </Modal>
    </div>
  );
}

function ChatLauncher({ name, avatarUrl, onOpen }: { name: string; avatarUrl: string | null; onOpen: () => void }) {
  const { t } = useTranslation();

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <Avatar name={name} src={avatarUrl} size="sm" />
        <div className="min-w-0">
          <h2 className="font-semibold">{t("chat.title")}</h2>
          <p dir="auto" className="text-sm text-muted">
            {t("chat.openHint", { name })}
          </p>
        </div>
      </div>
      <Button fullWidth className="mt-4" onClick={onOpen}>
        <Icon name="chat" className="h-5 w-5" />
        {t("chat.open")}
      </Button>
    </section>
  );
}
