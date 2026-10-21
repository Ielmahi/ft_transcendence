import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Modal } from "../components/ui/Modal";
import { Pagination } from "../components/ui/Pagination";
import { Rating } from "../components/ui/Rating";
import { Skeleton } from "../components/ui/Skeleton";
import { Tabs } from "../components/ui/Tabs";
import { useToast } from "../components/ui/Toast";
import type { Role } from "../lib/api/auth";
import {
  BOOKING_STATUSES,
  listBookings,
  runBookingAction,
  type BookingList,
  type BookingStatus,
  type BookingSummary,
  type BookingTransition,
} from "../lib/api/bookings";
import { getMyProvider } from "../lib/api/providers";
import { useAuth } from "../lib/auth/AuthProvider";
import { formatDateTime } from "../lib/format";
import { usePageTitle } from "../lib/hooks/usePageTitle";

/* /dashboard: a client's bookings, or a cleaner's jobs. One page, one
   endpoint (GET /bookings?as=), a tab per status. The tab and the page live
   in the URL, so a refresh or the Back button keeps them. */

const PER_PAGE = 10;

type ListState = { status: "loading" } | { status: "error" } | { status: "done"; list: BookingList };

function parseStatus(value: string | null): BookingStatus {
  return BOOKING_STATUSES.find((s) => s === value) ?? "requested";
}

export function Dashboard() {
  const { t } = useTranslation();
  const { user, providerProfile, needsOnboarding, setProviderProfile } = useAuth();
  const [params, setParams] = useSearchParams();
  const role = user?.role;
  usePageTitle(t(user?.role === "provider" ? "nav.myJobs" : "nav.myBookings"));

  /* A cleaner's rating changes when clients review: read it fresh each time
     the dashboard opens, not only at login. */
  useEffect(() => {
    if (role !== "provider") return;
    let current = true;
    getMyProvider().then(
      ({ providerProfile: fresh }) => current && setProviderProfile(fresh),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [role, setProviderProfile]);

  /* RequireAuth only lets a logged-in user reach this page. */
  if (!user) return null;
  const as = user.role;

  return (
    <Container className="py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t(`dashboard.title.${as}`)}</h1>
          <p className="mt-2 text-muted">{t(`dashboard.subtitle.${as}`)}</p>
        </div>
        {as === "customer" && (
          <Link to="/cleaners" className={buttonClasses()}>
            <Icon name="search" className="h-5 w-5" />
            {t("dashboard.book")}
          </Link>
        )}
      </div>

      {/* A cleaner without a profile can't receive anything yet. */}
      {needsOnboarding ? (
        <div className="mt-10">
          <EmptyState
            icon="user"
            title={t("dashboard.onboarding.title")}
            message={t("dashboard.onboarding.message")}
            action={
              <Link to="/onboarding" className={buttonClasses({ size: "sm" })}>
                {t("dashboard.onboarding.button")}
              </Link>
            }
          />
        </div>
      ) : (
        <BookingTabs
          as={as}
          status={parseStatus(params.get("status"))}
          page={Math.max(1, Number(params.get("page")) || 1)}
          onNavigate={(status, page) => setParams(page > 1 ? { status, page: String(page) } : { status })}
          header={(counts) =>
            as === "provider" && providerProfile ? (
              <ProviderStats
                ratingAvg={providerProfile.ratingAvg}
                reviewCount={providerProfile.reviewCount}
                isAvailable={providerProfile.isAvailable}
                counts={counts}
              />
            ) : null
          }
        />
      )}
    </Container>
  );
}

/* ---------------- the list ---------------- */

function BookingTabs({
  as,
  status,
  page,
  onNavigate,
  header,
}: {
  as: Role;
  status: BookingStatus;
  page: number;
  onNavigate: (status: BookingStatus, page: number) => void;
  header: (counts: Record<BookingStatus, number> | null) => ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  /* The tab numbers stay on screen while another tab loads. */
  const [counts, setCounts] = useState<Record<BookingStatus, number> | null>(null);
  const [declining, setDeclining] = useState<BookingSummary | null>(null);
  const [running, setRunning] = useState<string | null>(null);

  const load = useCallback(
    (quiet: boolean) => {
      let current = true;
      if (!quiet) setState({ status: "loading" });
      listBookings({ as, status, page, perPage: PER_PAGE }).then(
        (list) => {
          if (!current) return;
          setState({ status: "done", list });
          setCounts(list.counts);
        },
        () => current && setState({ status: "error" }),
      );
      return () => {
        current = false;
      };
    },
    [as, status, page],
  );

  useEffect(() => load(false), [load, attempt]);

  /* Blocks a second click at once (disabled only applies at the next
     render, so a fast double click would send the action twice). */
  const inFlight = useRef(false);

  /* Accept answers at once; decline asks first, since it's final. After
     either, the list is read again quietly: the row moves to its new tab. */
  async function run(booking: BookingSummary, action: BookingTransition) {
    if (inFlight.current) return;
    inFlight.current = true;
    setRunning(booking.id);
    try {
      await runBookingAction(booking.id, action);
      setDeclining(null);
      toast(t(`bookingDetail.actions.${action}.done`), "success");
      load(true);
    } catch {
      toast(t("bookingDetail.actions.failed"), "error");
      load(true);
    } finally {
      inFlight.current = false;
      setRunning(null);
    }
  }

  const items = BOOKING_STATUSES.map((s) => ({ id: s, label: t(`dashboard.tabs.${s}`), count: counts?.[s] }));

  return (
    <>
      {header(counts)}

      <div className="mt-8">
        <Tabs items={items} value={status} onChange={(next) => onNavigate(next, 1)}>
          {state.status === "loading" && (
            <div role="status" className="space-y-3">
              <span className="sr-only">{t("search.loading")}</span>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20 w-full rounded-card" />
              ))}
            </div>
          )}

          {state.status === "error" && (
            <EmptyState
              icon="close"
              title={t("search.error.title")}
              message={t("dashboard.error")}
              action={
                <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                  {t("search.error.retry")}
                </Button>
              }
            />
          )}

          {state.status === "done" && state.list.data.length === 0 && (
            <EmptyState
              icon="calendar"
              title={t(`dashboard.empty.${status}`)}
              message={t(`dashboard.emptyText.${as}`)}
              action={
                as === "customer" ? (
                  <Link to="/cleaners" className={buttonClasses({ size: "sm", variant: "secondary" })}>
                    {t("nav.findCleaner")}
                  </Link>
                ) : undefined
              }
            />
          )}

          {state.status === "done" && state.list.data.length > 0 && (
            <>
              <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                {state.list.data.map((booking) => (
                  <BookingRow
                    key={booking.id}
                    booking={booking}
                    busy={running === booking.id}
                    onAccept={() => run(booking, "accept")}
                    onDecline={() => setDeclining(booking)}
                  />
                ))}
              </ul>
              {state.list.total > PER_PAGE && (
                <div className="mt-6">
                  <Pagination
                    page={page}
                    totalPages={Math.ceil(state.list.total / PER_PAGE)}
                    onPageChange={(next) => onNavigate(status, next)}
                  />
                </div>
              )}
            </>
          )}
        </Tabs>
      </div>

      <Modal
        open={declining !== null}
        onClose={() => running === null && setDeclining(null)}
        title={t("bookingDetail.actions.decline.title")}
        footer={
          declining && (
            <>
              <Button variant="secondary" onClick={() => setDeclining(null)} disabled={running !== null}>
                {t("bookingDetail.actions.keep")}
              </Button>
              <Button variant="danger" onClick={() => run(declining, "decline")} disabled={running !== null}>
                {running ? t("bookingDetail.actions.running") : t("bookingDetail.actions.decline.confirm")}
              </Button>
            </>
          )
        }
      >
        {declining && t("bookingDetail.actions.decline.message", { name: declining.counterpart.fullName })}
      </Modal>
    </>
  );
}

function BookingRow({
  booking,
  busy,
  onAccept,
  onDecline,
}: {
  booking: BookingSummary;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { counterpart } = booking;
  const canAnswer = booking.allowedActions.includes("accept");

  return (
    /* The whole row opens the booking (the link's ::after covers it); the
       buttons sit above that layer, so they stay separate controls. */
    <li className="relative flex flex-wrap items-center gap-4 p-4 transition-colors hover:bg-sand/60">
      <Avatar name={counterpart.fullName} src={counterpart.avatarUrl} size="md" />
      <div className="min-w-0 flex-1">
        <Link
          to={`/bookings/${booking.id}`}
          dir="auto"
          className="font-semibold after:absolute after:inset-0 focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand-500"
        >
          {counterpart.fullName}
        </Link>
        <p className="mt-0.5 text-sm text-muted">
          {formatDateTime(booking.scheduledAt, i18n.language)} · {t("booking.hoursCount", { count: booking.hours })} ·{" "}
          <span className="font-medium text-ink">{booking.price} MAD</span>
        </p>
      </div>

      {canAnswer ? (
        <div className="relative z-10 flex w-full gap-2 sm:w-auto">
          <Button size="sm" className="flex-1 sm:flex-none" disabled={busy} onClick={onAccept}>
            {busy ? t("bookingDetail.actions.running") : t("bookingDetail.actions.accept.button")}
          </Button>
          <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" disabled={busy} onClick={onDecline}>
            {t("bookingDetail.actions.decline.button")}
          </Button>
        </div>
      ) : booking.allowedActions.includes("review") ? (
        <Link
          to={`/bookings/${booking.id}/review`}
          className={buttonClasses({ size: "sm", variant: "secondary", className: "relative z-10" })}
        >
          <Icon name="star" className="h-4 w-4 text-star" />
          {t("bookingDetail.leaveReview")}
        </Link>
      ) : (
        <Icon name="arrow" className="h-5 w-5 text-muted rtl:rotate-180" />
      )}
    </li>
  );
}

/* ---------------- a cleaner's numbers ---------------- */

function ProviderStats({
  ratingAvg,
  reviewCount,
  isAvailable,
  counts,
}: {
  ratingAvg: number;
  reviewCount: number;
  isAvailable: boolean;
  counts: Record<BookingStatus, number> | null;
}) {
  const { t } = useTranslation();

  return (
    <div className="mt-8 space-y-4">
      {/* Not taking bookings: said first, with the way to change it. */}
      {!isAvailable && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-clay-500/30 bg-clay-50 p-4">
          <p className="text-sm text-clay-600">{t("dashboard.unavailable")}</p>
          <Link to="/settings" className="text-sm font-medium text-clay-600 underline underline-offset-4">
            {t("dashboard.changeInSettings")}
          </Link>
        </div>
      )}

      {/* Phones: the rating on its own row, the two counts side by side
          beneath it, so the three take two short rows instead of a screen. */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label={t("dashboard.stats.rating")} className="col-span-2 sm:col-span-1">
          <Rating value={ratingAvg} count={reviewCount} />
        </Stat>
        <Stat label={t("dashboard.stats.completed")}>{counts ? counts.completed : "—"}</Stat>
        <Stat label={t("dashboard.stats.pending")}>{counts ? counts.requested : "—"}</Stat>
      </dl>
    </div>
  );
}

function Stat({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border border-line bg-surface p-4 ${className}`}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight">{children}</dd>
    </div>
  );
}
