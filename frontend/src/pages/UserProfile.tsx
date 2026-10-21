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

type State =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "done"; user: PublicUser };

/* /users/:id: a person's public profile, the page the User management module
   asks for. Name, photo (initials when there is none), role, member since,
   online status, and the friend button. Never the email or the phone. */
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

  /* When a friend action found things changed: read again quietly, no
     skeleton flash. */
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

  return (
    <Container className="py-10">
      {/* Flat header: avatar beside the name, no cover band. */}
      <article className="mx-auto max-w-3xl rounded-card border border-line bg-surface p-6 sm:p-8">
        {/* Phones: avatar and name on one line, the button under them;
            from sm, all three on one line. */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-5">
            <Avatar name={user.fullName} src={user.avatarUrl} size="lg" online={user.isOnline} />

            <div className="min-w-0 flex-1">
              {/* <bdi>, not dir="auto" on the heading: the name keeps its own
                  direction, while the line stays aligned with the page (right
                  in Arabic). */}
              <h1 className="font-display text-3xl font-semibold tracking-tight">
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

          {/* Your own profile: no friend button, a way to edit it instead. */}
          {isMe ? (
            <Link to="/settings" className={buttonClasses({ variant: "secondary" })}>
              {t("userProfile.edit")}
            </Link>
          ) : (
            <FriendButton
              user={user}
              onChange={(next) => setState({ status: "done", user: { ...user, ...next } })}
              onStale={refresh}
            />
          )}
        </div>

        {isMe && <p className="mt-6 rounded-field bg-sand px-4 py-3 text-sm text-muted">{t("userProfile.selfNote")}</p>}
      </article>
    </Container>
  );
}
