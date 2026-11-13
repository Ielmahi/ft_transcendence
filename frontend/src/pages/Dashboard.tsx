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
import { StatusPill } from "../components/ui/StatusPill";
import { Tabs } from "../components/ui/Tabs";
import { useToast } from "../components/ui/Toast";
import type { Role } from "../lib/api/auth";
import {
  BOOKING_STATUSES,
  listBookingGroups,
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
import { bookingIdOf } from "../lib/notifications/describe";
import { useNotifications } from "../lib/notifications/NotificationsProvider";

const PER_PAGE = 10;

type ListState = { status: "loading" } | { status: "error" } | { status: "done"; list: BookingList };

function parseStatus(value: string | null): BookingStatus {
  return BOOKING_STATUSES.find((s) => s === value) ?? "requested";
}

type CustomerTab = "upcoming" | "pending" | "completed" | "cancelled";

const CUSTOMER_TABS: { id: CustomerTab; statuses: BookingStatus[]; soonestFirst: boolean }[] = [
  { id: "upcoming", statuses: ["accepted"], soonestFirst: true },
  { id: "pending", statuses: ["requested"], soonestFirst: true },
  { id: "completed", statuses: ["completed"], soonestFirst: false },
  { id: "cancelled", statuses: ["cancelled", "declined"], soonestFirst: false },
];

function parseTab(value: string | null): CustomerTab {
  return CUSTOMER_TABS.find((tab) => tab.id === value)?.id ?? "upcoming";
}

type GroupState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; data: BookingSummary[]; counts: Record<BookingStatus, number> };

export function Dashboard() {
  const { t } = useTranslation();
  const { user, providerProfile, needsOnboarding, setProviderProfile } = useAuth();
  const { subscribe } = useNotifications();
  const [params, setParams] = useSearchParams();
  const role = user?.role;
  usePageTitle(t(user?.role === "provider" ? "nav.myJobs" : "nav.myBookings"));

  useEffect(() => {
    if (role !== "provider" || needsOnboarding) return;
    let current = true;
    getMyProvider().then(
      ({ providerProfile: fresh }) => current && setProviderProfile(fresh),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [role, needsOnboarding, setProviderProfile]);

  useEffect(() => {
    if (role !== "provider") return;
    return subscribe((change) => {
      if (change.type !== "created" || change.notification.type !== "review_received") return;
      getMyProvider().then(
        ({ providerProfile: fresh }) => setProviderProfile(fresh),
        () => {},
      );
    });
  }, [role, subscribe, setProviderProfile]);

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
      ) : as === "customer" ? (
        <CustomerBookings
          tab={parseTab(params.get("tab"))}
          page={Math.max(1, Number(params.get("page")) || 1)}
          onNavigate={(tab, page) => setParams(page > 1 ? { tab, page: String(page) } : { tab })}
        />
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

  const { subscribe } = useNotifications();
  useEffect(
    () =>
      subscribe((change) => {
        if (change.type === "created" && bookingIdOf(change.notification)) load(true);
      }),
    [subscribe, load],
  );

  const inFlight = useRef(false);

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
    <li className="relative flex flex-wrap items-center gap-4 p-4 transition-colors hover:bg-sand/60">
      <Avatar name={counterpart.fullName} src={counterpart.avatarUrl} size="md" />
      <div className="min-w-0 flex-1 break-words">
        <Link
          to={`/bookings/${booking.id}`}
          dir="auto"
          className="font-semibold after:absolute after:inset-0 focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus"
        >
          {counterpart.fullName}
        </Link>
        <p className="mt-0.5 text-sm text-muted">
          {formatDateTime(booking.scheduledAt, i18n.language)} · {t("booking.hoursCount", { count: booking.hours })} ·{" "}
          <span className="font-medium text-ink">
            {booking.price} {t("common.currency")}
          </span>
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
      {!isAvailable && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-clay-500/30 bg-clay-50 p-4">
          <p className="text-sm text-clay-600">{t("dashboard.unavailable")}</p>
          <Link to="/settings" className="text-sm font-medium text-clay-600 underline underline-offset-4">
            {t("dashboard.changeInSettings")}
          </Link>
        </div>
      )}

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

function CustomerBookings({
  tab,
  page,
  onNavigate,
}: {
  tab: CustomerTab;
  page: number;
  onNavigate: (tab: CustomerTab, page: number) => void;
}) {
  const { t } = useTranslation();
  const { subscribe } = useNotifications();
  const [state, setState] = useState<GroupState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const load = useCallback((quiet: boolean) => {
    let current = true;
    if (!quiet) setState({ status: "loading" });
    listBookingGroups("customer", [...BOOKING_STATUSES]).then(
      ({ data, counts }) => current && setState({ status: "done", data, counts }),
      () => current && !quiet && setState({ status: "error" }),
    );
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => load(false), [load, attempt]);

  useEffect(
    () =>
      subscribe((change) => {
        if (change.type === "created" && bookingIdOf(change.notification)) load(true);
      }),
    [subscribe, load],
  );

  const current = CUSTOMER_TABS.find((item) => item.id === tab) ?? CUSTOMER_TABS[0]!;
  const counts = state.status === "done" ? state.counts : null;
  const items = CUSTOMER_TABS.map((item) => ({
    id: item.id,
    label: t(`dashboard.customerTabs.${item.id}`),
    count: counts ? item.statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0) : undefined,
  }));

  const list =
    state.status === "done"
      ? state.data
          .filter((b) => current.statuses.includes(b.status))
          .sort((a, b) => {
            const diff = Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);
            return current.soonestFirst ? diff : -diff;
          })
      : [];
  const totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const shown = list.slice((Math.min(page, totalPages) - 1) * PER_PAGE, Math.min(page, totalPages) * PER_PAGE);
  const emptyKey: Record<CustomerTab, BookingStatus> = {
    upcoming: "accepted",
    pending: "requested",
    completed: "completed",
    cancelled: "cancelled",
  };

  return (
    <div className="mt-8">
      <Tabs items={items} value={tab} onChange={(next) => onNavigate(next, 1)}>
        {state.status === "loading" && (
          <div role="status" className="space-y-3">
            <span className="sr-only">{t("search.loading")}</span>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-card" />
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

        {state.status === "done" && shown.length === 0 && (
          <EmptyState
            icon="calendar"
            title={t(`dashboard.empty.${emptyKey[tab]}`)}
            message={t("dashboard.emptyText.customer")}
            action={
              <Link to="/cleaners" className={buttonClasses({ size: "sm", variant: "secondary" })}>
                {t("nav.findCleaner")}
              </Link>
            }
          />
        )}

        {state.status === "done" && shown.length > 0 && (
          <>
            <ul className="space-y-3">
              {shown.map((booking) => (
                <CustomerBookingCard key={booking.id} booking={booking} showStatus={current.statuses.length > 1} />
              ))}
            </ul>
            {totalPages > 1 && (
              <div className="mt-6">
                <Pagination page={Math.min(page, totalPages)} totalPages={totalPages} onPageChange={(next) => onNavigate(tab, next)} />
              </div>
            )}
          </>
        )}
      </Tabs>
    </div>
  );
}

function CustomerBookingCard({ booking, showStatus }: { booking: BookingSummary; showStatus: boolean }) {
  const { t, i18n } = useTranslation();
  const { counterpart } = booking;

  const action =
    booking.status === "requested"
      ? { to: `/bookings/${booking.id}`, label: t("dashboard.card.view"), icon: "arrow" as const, primary: false }
      : booking.status === "accepted"
        ? { to: `/bookings/${booking.id}?chat=1`, label: t("dashboard.card.message"), icon: "chat" as const, primary: true }
        : booking.allowedActions.includes("review")
          ? { to: `/bookings/${booking.id}/review`, label: t("bookingDetail.leaveReview"), icon: "star" as const, primary: true }
          : { to: `/cleaners/${counterpart.id}/book`, label: t("dashboard.card.bookAgain"), icon: "refresh" as const, primary: false };

  return (
    <li className="relative flex flex-wrap items-center gap-4 rounded-card border border-line bg-surface p-4 transition-colors hover:border-muted/40 sm:flex-nowrap sm:p-5">
      <Avatar name={counterpart.fullName} src={counterpart.avatarUrl} size="md" />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/bookings/${booking.id}`}
            dir="auto"
            className="truncate font-semibold after:absolute after:inset-0 after:rounded-card focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-focus"
          >
            {counterpart.fullName}
          </Link>
          {showStatus && <StatusPill status={booking.status} />}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="flex items-center gap-1.5">
            <Icon name="calendar" className="h-4 w-4" />
            <time dateTime={booking.scheduledAt}>{formatDateTime(booking.scheduledAt, i18n.language)}</time>
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="clock" className="h-4 w-4" />
            {t("booking.hoursCount", { count: booking.hours })}
          </span>
          <span className="font-medium text-ink">
            <span className="font-mono">{booking.price}</span> {t("common.currency")}
          </span>
        </p>
      </div>

      <Link
        to={action.to}
        className={buttonClasses({
          size: "sm",
          variant: action.primary ? "primary" : "secondary",
          className: "relative z-10 w-full sm:w-auto",
        })}
      >
        {action.icon !== "arrow" && <Icon name={action.icon} className="h-4 w-4" />}
        {action.label}
        {action.icon === "arrow" && <Icon name="arrow" className="h-4 w-4" />}
      </Link>
    </li>
  );
}
