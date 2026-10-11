import { useEffect, useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useParams } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Modal } from "../components/ui/Modal";
import { Reveal } from "../components/ui/Reveal";
import { Skeleton } from "../components/ui/Skeleton";
import { StatusPill } from "../components/ui/StatusPill";
import { useToast } from "../components/ui/Toast";
import {
  cancelBooking,
  getBooking,
  type Booking,
  type BookingDetail as Detail,
  type BookingStatus,
} from "../lib/api/bookings";
import { isNotFound } from "../lib/api/errors";
import { formatDate, formatDateTime } from "../lib/format";

type State =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "done"; detail: Detail };

/* The booking form sends the user here with { justSent: true }, to show the
   "Request sent" banner once. A visit from anywhere else has no state. */
function arrivedFromForm(state: unknown): boolean {
  return typeof state === "object" && state !== null && "justSent" in state;
}

export function BookingDetail() {
  const { id = "" } = useParams();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const locale = i18n.language as "fr" | "ar" | "en";

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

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

  if (state.status === "loading") {
    return (
      <Container className="py-10">
        <div role="status" className="space-y-8">
          <span className="sr-only">{t("search.loading")}</span>
          <Skeleton className="h-10 w-72" />
          <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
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

  const { booking, allowedActions } = state.detail;
  const name = booking.provider.fullName;
  const justSent = arrivedFromForm(location.state) && booking.status === "requested";

  return (
    <Container className="py-10">
      {justSent && (
        <Reveal>
          <div
            role="status"
            className="mb-8 flex items-start gap-3 rounded-card border border-brand-500/30 bg-brand-50 p-4 sm:items-center"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
              <Icon name="check" className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-brand-700">{t("bookingDetail.sent.title", { name })}</p>
              <p className="text-sm text-brand-700/80">{t("bookingDetail.sent.message", { name })}</p>
            </div>
          </div>
        </Reveal>
      )}

      <Reveal>
        <div className="flex flex-wrap items-center gap-3">
          <h1 dir="auto" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("bookingDetail.title", { name })}
          </h1>
          <StatusPill status={booking.status} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {t("bookingDetail.reference", {
            id: booking.id,
            date: formatDate(booking.createdAt, i18n.language),
          })}
        </p>
      </Reveal>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8">
          <Reveal>
            <section className="rounded-card border border-line bg-surface p-6">
              <h2 className="text-sm font-semibold">{t("bookingDetail.progress")}</h2>
              <div className="mt-6">
                <Progress booking={booking} />
              </div>
            </section>
          </Reveal>

          <Reveal delay={0.05}>
            <BookingDetails booking={booking} />
          </Reveal>
        </div>

        <aside className="h-fit lg:sticky lg:top-24">
          <Reveal delay={0.1}>
            <Actions
              booking={booking}
              canCancel={allowedActions.includes("cancel")}
              /* Re-read the booking quietly: no skeleton flash after a cancel. */
              onChanged={() =>
                getBooking(id, locale).then((detail) => setState({ status: "done", detail }))
              }
            />
          </Reveal>
        </aside>
      </div>
    </Container>
  );
}

/* ---------- where the booking is: a vertical timeline ---------- */

type Step = "sent" | "response" | "cleaning" | "pay";
type StepState = "done" | "current" | "upcoming";

const STEPS: Step[] = ["sent", "response", "cleaning", "pay"];

/* Which step the booking is at, read from its status. */
const CURRENT_STEP: Partial<Record<BookingStatus, number>> = {
  requested: 1,
  accepted: 2,
  completed: 3,
};

function Progress({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const name = booking.provider.fullName;
  const current = CURRENT_STEP[booking.status];

  /* Declined and cancelled leave the normal path: no timeline, just what
     happened and the way forward. */
  if (current === undefined) {
    return (
      <div className="rounded-field bg-sand p-4">
        <p className="font-medium">{t(`bookingDetail.closed.${booking.status}`, { name })}</p>
        <p className="mt-1 text-sm text-muted">{t("bookingDetail.closed.message")}</p>
        <Link to="/cleaners" className={`mt-4 ${buttonClasses({ size: "sm" })}`}>
          {t("bookingDetail.findAnother")}
        </Link>
      </div>
    );
  }

  const texts: Record<Step, string> = {
    sent: formatDateTime(booking.createdAt, i18n.language),
    response: t("bookingDetail.steps.responseText", { name }),
    cleaning: formatDateTime(booking.scheduledAt, i18n.language),
    pay: t("bookingDetail.steps.payText", { name }),
  };

  return (
    <ol>
      {STEPS.map((step, index) => {
        const stepState: StepState = index < current ? "done" : index === current ? "current" : "upcoming";
        const isLast = index === STEPS.length - 1;

        return (
          <li
            key={step}
            /* Screen readers announce "current step" on this item. */
            aria-current={stepState === "current" ? "step" : undefined}
            className="relative flex gap-4 pb-8 last:pb-0"
          >
            {/* The line joining this dot to the next one. */}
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
                {t(`bookingDetail.steps.${step}`, { name })}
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
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
        <Icon name="check" className="h-4 w-4" />
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-brand-600 bg-surface">
        {/* A soft pulse: "this is where we are, waiting". */}
        <span className="absolute inset-0 animate-ping rounded-full bg-brand-500/30" />
        <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
      </span>
    );
  }
  return <span className="relative h-8 w-8 shrink-0 rounded-full border-2 border-line bg-surface" />;
}

/* ---------- what was booked ---------- */

function BookingDetails({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();

  return (
    <section className="rounded-card border border-line bg-surface p-6">
      <h2 className="text-sm font-semibold">{t("bookingDetail.details")}</h2>
      <dl className="mt-4 divide-y divide-line text-sm">
        <Row label={t("booking.when")}>{formatDateTime(booking.scheduledAt, i18n.language)}</Row>
        <Row label={t("booking.address")}>
          <span dir="auto">{booking.address}</span>
        </Row>
        <Row label={t("booking.duration")}>{t("booking.hoursCount", { count: booking.hours })}</Row>
        {booking.notes && (
          <Row label={t("bookingDetail.notes")}>
            {/* Keeps the line breaks the customer typed. */}
            <span dir="auto" className="whitespace-pre-line">
              {booking.notes}
            </span>
          </Row>
        )}
        <div className="flex items-baseline justify-between gap-4 pt-4">
          <dt className="font-medium">{t("booking.estimatedTotal")}</dt>
          <dd className="text-2xl font-semibold tracking-tight">{booking.price} MAD</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted">{t("booking.priceNote")}</p>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/* ---------- the cleaner and what the user can do ---------- */

function Actions({
  booking,
  canCancel,
  onChanged,
}: {
  booking: Booking;
  canCancel: boolean;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const hintId = useId();
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const name = booking.provider.fullName;
  const waiting = booking.status === "requested";

  async function cancel() {
    setCancelling(true);
    try {
      await cancelBooking(booking.id);
      setConfirming(false);
      toast(t("bookingDetail.cancel.done"), "success");
      onChanged();
    } catch {
      toast(t("bookingDetail.cancel.failed"), "error");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="rounded-card border border-line bg-surface p-6 shadow-xl shadow-brand-500/5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{t("bookingDetail.yourCleaner")}</p>
      <div className="mt-3 flex items-center gap-3">
        <Avatar name={name} src={booking.provider.avatarUrl} size="md" />
        <div className="min-w-0">
          <p dir="auto" className="font-semibold">
            {name}
          </p>
          <p className="flex items-center gap-1 text-sm text-muted">
            <Icon name="pin" className="h-4 w-4" />
            <span dir="auto">{booking.provider.city}</span>
          </p>
        </div>
      </div>
      <Link
        to={`/cleaners/${booking.provider.id}`}
        className="mt-3 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        {t("common.viewProfile")}
      </Link>

      {(waiting || booking.status === "accepted") && (
        <div className="mt-6 space-y-3 border-t border-line pt-6">
          {/* The chat (Boxee's WebSocket) plugs in here. Until it exists, and
              while the request waits for an answer, the button is off. */}
          <Button fullWidth disabled aria-describedby={waiting ? hintId : undefined}>
            <Icon name="chat" className="h-5 w-5" />
            {t("bookingDetail.message")}
          </Button>
          {waiting && (
            <p id={hintId} className="text-center text-xs text-muted">
              {t("bookingDetail.messageHint", { name })}
            </p>
          )}

          {canCancel && (
            <Button variant="secondary" fullWidth onClick={() => setConfirming(true)}>
              {t("bookingDetail.cancel.button")}
            </Button>
          )}
        </div>
      )}

      <Modal
        open={confirming}
        onClose={() => !cancelling && setConfirming(false)}
        title={t("bookingDetail.cancel.title")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={cancelling}>
              {t("bookingDetail.cancel.keep")}
            </Button>
            <Button variant="danger" onClick={cancel} disabled={cancelling}>
              {cancelling ? t("bookingDetail.cancel.cancelling") : t("bookingDetail.cancel.confirm")}
            </Button>
          </>
        }
      >
        {t("bookingDetail.cancel.message", { name })}
      </Modal>
    </div>
  );
}
