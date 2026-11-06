import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { FriendButton } from "../components/friends/FriendButton";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Skeleton } from "../components/ui/Skeleton";
import { isNotFound } from "../lib/api/errors";
import { getUser, type PublicUser } from "../lib/api/users";
import { useAuth } from "../lib/auth/AuthProvider";
import { formatMonthYear } from "../lib/format";
import { usePageTitle } from "../lib/hooks/usePageTitle";
import { friendIdOf } from "../lib/notifications/describe";
import { useNotifications } from "../lib/notifications/NotificationsProvider";

type State =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "done"; user: PublicUser };

export function UserProfile() {
  const { id = "" } = useParams();
  const { t, i18n } = useTranslation();
  const { user: me } = useAuth();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  usePageTitle(state.status === "done" ? state.user.fullName : undefined);

  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    getUser(id).then(
      (user) => current && setState({ status: "done", user }),
      (error) => current && setState({ status: isNotFound(error) ? "notFound" : "error" }),
    );
    return () => {
      current = false;
    };
  }, [id, attempt]);

  const { subscribe } = useNotifications();
  useEffect(
    () =>
      subscribe((change) => {
        if (change.type !== "created" || friendIdOf(change.notification) !== id) return;
        getUser(id).then(
          (user) => setState({ status: "done", user }),
          () => {},
        );
      }),
    [subscribe, id],
  );

  function refresh(): Promise<void> {
    return getUser(id).then(
      (user) => setState({ status: "done", user }),
      () => {},
    );
  }

  if (state.status === "loading") {
    return (
      <Container className="py-10">
        <div role="status" className="mx-auto max-w-3xl">
          <span className="sr-only">{t("search.loading")}</span>
          <Skeleton className="h-72 w-full rounded-card" />
        </div>
      </Container>
    );
  }

  if (state.status === "notFound") {
    return (
      <Container className="py-20">
        <EmptyState
          icon="user"
          title={t("userProfile.notFound.title")}
          message={t("userProfile.notFound.message")}
          action={
            <Link to="/" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {t("notFound.back")}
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

  const { user } = state;
  const isMe = me?.id === user.id;
  const canBeFriends = !!me && me.role !== user.role;
  const canBook = me?.role === "customer" && user.role === "provider" && !!user.providerId;

  return (
    <Container className="py-10">
      <article className="mx-auto max-w-3xl rounded-card border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-5">
            <Avatar name={user.fullName} src={user.avatarUrl} size="lg" online={user.isOnline} />

            <div className="min-w-0 flex-1">
              <h1 className="break-words font-display text-3xl font-semibold tracking-tight">
                <bdi>{user.fullName}</bdi>
              </h1>

              <ul className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
                <li className="inline-flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      user.role === "provider" ? "bg-brand-50 text-brand-700" : "bg-sand text-ink"
                    }`}
                  >
                    {t(`userProfile.role.${user.role}`)}
                  </span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${user.isOnline ? "bg-ok" : "bg-muted"}`}
                  />
                  {user.isOnline ? t("common.online") : t("common.offline")}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Icon name="calendar" className="h-4 w-4" />
                  {t("profile.memberSince", { date: formatMonthYear(user.memberSince, i18n.language) })}
                </li>
              </ul>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isMe ? (
              <Link to="/settings" className={buttonClasses({ variant: "secondary" })}>
                {t("userProfile.edit")}
              </Link>
            ) : (
              <>
                {canBook && (
                  <Link to={`/cleaners/${user.providerId}/book`} className={buttonClasses()}>
                    {t("userProfile.book", { name: user.fullName })}
                  </Link>
                )}
                {canBeFriends && (
                  <FriendButton
                    user={user}
                    onChange={(next) => setState({ status: "done", user: { ...user, ...next } })}
                    onStale={refresh}
                  />
                )}
              </>
            )}
          </div>
        </div>

        {isMe && <p className="mt-6 rounded-field bg-sand px-4 py-3 text-sm text-muted">{t("userProfile.selfNote")}</p>}
      </article>
    </Container>
  );
}
