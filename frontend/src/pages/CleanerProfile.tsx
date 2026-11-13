import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { FriendButton } from "../components/friends/FriendButton";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Pagination } from "../components/ui/Pagination";
import { Rating } from "../components/ui/Rating";
import { Reveal } from "../components/ui/Reveal";
import { Skeleton } from "../components/ui/Skeleton";
import { isNotFound } from "../lib/api/errors";
import { getUser, type PublicUser } from "../lib/api/users";
import { useAuth } from "../lib/auth/AuthProvider";
import {
  getProvider,
  listReviews,
  type Page,
  type ProviderProfile,
  type Review,
} from "../lib/api/providers";
import { formatDate, formatMonthYear } from "../lib/format";
import { usePageTitle } from "../lib/hooks/usePageTitle";

const REVIEWS_PER_PAGE = 5;

type ProfileState =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "done"; profile: ProviderProfile };

type ReviewsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; result: Page<Review> };

export function CleanerProfile() {
  const { id = "" } = useParams();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const locale = i18n.language as "fr" | "ar" | "en";

  const [profile, setProfile] = useState<ProfileState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  usePageTitle(profile.status === "done" ? profile.profile.fullName : undefined);

  useEffect(() => {
    let current = true;
    setProfile({ status: "loading" });
    getProvider(id, locale).then(
      (data) => current && setProfile({ status: "done", profile: data }),
      (error) => current && setProfile({ status: isNotFound(error) ? "notFound" : "error" }),
    );
    return () => {
      current = false;
    };
  }, [id, locale, attempt]);

  const [friendUser, setFriendUser] = useState<PublicUser | null>(null);
  const profileUserId = profile.status === "done" ? profile.profile.userId : undefined;
  const isCustomer = user?.role === "customer";
  useEffect(() => {
    if (!isCustomer || !profileUserId) {
      setFriendUser(null);
      return;
    }
    let current = true;
    getUser(profileUserId).then(
      (found) => current && setFriendUser(found),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [isCustomer, profileUserId]);

  function refreshFriend(): Promise<void> {
    if (!profileUserId) return Promise.resolve();
    return getUser(profileUserId).then(setFriendUser, () => {});
  }

  if (profile.status === "loading") return <ProfileSkeleton />;

  if (profile.status === "notFound") {
    return (
      <Container className="py-20">
        <EmptyState
          icon="user"
          title={t("profile.notFound.title")}
          message={t("profile.notFound.message")}
          action={
            <Link to="/cleaners" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {t("profile.backToSearch")}
            </Link>
          }
        />
      </Container>
    );
  }

  if (profile.status === "error") {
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

  const cleaner = profile.profile;

  return (
    <Container className="pb-28 pt-10 lg:py-10">
      <Link
        to="/cleaners"
        className="group inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <Icon
          name="arrow"
          className="h-4 w-4 rotate-180 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5"
        />
        {t("profile.backToSearch")}
      </Link>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-8">
          <Reveal>
            <header className="rounded-card border border-line bg-surface p-6">
              <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:gap-5">
                <div className="flex min-w-0 flex-1 items-center gap-5">
                  <Avatar name={cleaner.fullName} src={cleaner.avatarUrl} size="lg" />

                  <div className="min-w-0 flex-1">
                    <h1 dir="auto" className="break-words font-display text-3xl font-semibold tracking-tight">
                      {cleaner.fullName}
                    </h1>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
                      <span className="flex items-center gap-1">
                        <Icon name="pin" className="h-4 w-4" />
                        <span dir="auto">{cleaner.city}</span>
                      </span>
                      <Rating value={cleaner.ratingAvg} count={cleaner.reviewCount} size="sm" />
                      <span className="flex items-center gap-1">
                        <Icon name="calendar" className="h-4 w-4" />
                        {t("profile.memberSince", { date: formatMonthYear(cleaner.memberSince, locale) })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 self-start sm:flex-col sm:items-end sm:self-auto">
                  <span
                    className={
                      cleaner.isAvailable
                        ? "rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700"
                        : "rounded-full bg-sand px-3 py-1 text-sm font-medium text-muted"
                    }
                  >
                    {cleaner.isAvailable ? t("profile.available") : t("common.unavailable")}
                  </span>
                  {friendUser && (
                    <FriendButton
                      user={friendUser}
                      variant="secondary"
                      compact
                      onChange={(next) => setFriendUser({ ...friendUser, ...next })}
                      onStale={refreshFriend}
                    />
                  )}
                </div>
              </div>
            </header>
          </Reveal>

          {cleaner.bio && (
            <Reveal>
              <section className="rounded-card border border-line bg-surface p-6">
                <h2 className="text-lg font-semibold tracking-tight">{t("profile.about")}</h2>
                <p dir="auto" className="mt-3 leading-relaxed text-muted">
                  {cleaner.bio}
                </p>
              </section>
            </Reveal>
          )}

          <ReviewsSection key={cleaner.id} cleanerId={cleaner.id} total={cleaner.reviewCount} />
        </div>

        <aside className="h-fit lg:sticky lg:top-24">
          <Reveal delay={0.1}>
            <div className="rounded-card border border-line bg-surface p-6">
              <p className="text-3xl font-semibold tracking-tight">
                {cleaner.hourlyRate}{" "}
                <span className="text-base font-normal text-muted">{t("common.perHour")}</span>
              </p>
              <p className="mt-2 text-sm text-muted">{t("profile.priceNote")}</p>

              {user?.role === "provider" ? (
                <p className="mt-6 rounded-field bg-sand px-4 py-3 text-sm text-muted">
                  {t("profile.providerCantBook")}
                </p>
              ) : cleaner.isAvailable ? (
                <Link
                  to={`/cleaners/${cleaner.id}/book`}
                  className={buttonClasses({ size: "lg", fullWidth: true, className: "mt-6" })}
                >
                  {t("profile.book")}
                  <Icon name="arrow" className="h-5 w-5" />
                </Link>
              ) : (
                <Button size="lg" fullWidth disabled className="mt-6">
                  {t("common.unavailable")}
                </Button>
              )}

              <ul className="mt-6 space-y-3 text-sm text-muted">
                <li className="flex items-center gap-2">
                  <Icon name="check" className="h-4 w-4 text-brand-600" />
                  {t("profile.perks.noFee")}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="chat" className="h-4 w-4 text-brand-600" />
                  {t("profile.perks.chat")}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="clock" className="h-4 w-4 text-brand-600" />
                  {t("profile.perks.cancel")}
                </li>
              </ul>
            </div>
          </Reveal>
        </aside>
      </div>

      {user?.role !== "provider" && cleaner.isAvailable && (
        <div className="fixed inset-x-0 bottom-[var(--tabbar-h)] z-30 flex items-center justify-between gap-4 border-t border-line bg-surface px-4 py-3 shadow-[0_-4px_16px_rgb(0_0_0/0.06)] lg:hidden">
          <p className="text-xl font-semibold tracking-tight">
            {cleaner.hourlyRate}{" "}
            <span className="text-sm font-normal text-muted">{t("common.perHour")}</span>
          </p>
          <Link to={`/cleaners/${cleaner.id}/book`} className={buttonClasses()}>
            {t("profile.book")}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      )}
    </Container>
  );
}

function ReviewsSection({ cleanerId, total }: { cleanerId: string; total: number }) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [state, setState] = useState<ReviewsState>({ status: "loading" });

  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    listReviews(cleanerId, page, REVIEWS_PER_PAGE).then(
      (result) => current && setState({ status: "done", result }),
      () => current && setState({ status: "error" }),
    );
    return () => {
      current = false;
    };
  }, [cleanerId, page]);

  return (
    <section id="reviews" className="scroll-mt-24 rounded-card border border-line bg-surface p-6">
      <h2 className="text-lg font-semibold tracking-tight">
        {t("profile.reviews", { count: total })}
      </h2>

      {total === 0 && (
        <p className="mt-4 text-sm text-muted">{t("profile.noReviews")}</p>
      )}

      {total > 0 && state.status === "loading" && (
        <div role="status" className="mt-6 space-y-6">
          <span className="sr-only">{t("search.loading")}</span>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {state.status === "error" && (
        <p className="mt-4 text-sm text-danger">{t("search.error.message")}</p>
      )}

      {state.status === "done" && state.result.data.length > 0 && (
        <>
          <ul className="mt-6 divide-y divide-line">
            {state.result.data.map((review) => (
              <li key={review.id} className="flex gap-3 py-5 first:pt-0">
                <Avatar name={review.author.fullName} src={review.author.avatarUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span dir="auto" className="min-w-0 break-words font-medium">
                      {review.author.fullName}
                    </span>
                    <time dateTime={review.createdAt} className="text-xs text-muted">
                      {formatDate(review.createdAt, i18n.language)}
                    </time>
                  </div>
                  <Rating value={review.rating} size="sm" />
                  {review.comment && (
                    <p dir="auto" className="mt-2 text-sm text-muted">
                      {review.comment}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4">
            <Pagination
              page={state.result.page}
              totalPages={Math.ceil(state.result.total / state.result.perPage)}
              onPageChange={setPage}
            />
          </div>
        </>
      )}
    </section>
  );
}

function ProfileSkeleton() {
  const { t } = useTranslation();
  return (
    <Container className="py-10">
      <div role="status" className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[1fr_20rem]">
        <span className="sr-only">{t("search.loading")}</span>
        <div className="space-y-8">
          <div className="flex items-center gap-5 rounded-card border border-line bg-surface p-6">
            <Skeleton className="h-20 w-20 rounded-full" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-8 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
          <Skeleton className="h-32 w-full rounded-card" />
        </div>
        <Skeleton className="h-72 w-full rounded-card" />
      </div>
    </Container>
  );
}
