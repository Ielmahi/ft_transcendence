import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Modal } from "../components/ui/Modal";
import { Skeleton } from "../components/ui/Skeleton";
import { Tabs } from "../components/ui/Tabs";
import { useToast } from "../components/ui/Toast";
import { ApiError } from "../lib/api/errors";
import {
  acceptFriendRequest,
  deleteFriendRequest,
  getFriendRequests,
  getFriends,
  removeFriend,
  type Friend,
  type FriendPerson,
  type FriendRequests,
} from "../lib/api/friends";
import { formatDate } from "../lib/format";
import { usePageTitle } from "../lib/hooks/usePageTitle";
import { useNotifications } from "../lib/notifications/NotificationsProvider";

type Tab = "friends" | "received" | "sent";
const TABS: Tab[] = ["friends", "received", "sent"];

type Data = { friends: Friend[]; requests: FriendRequests };
type State = { status: "loading" } | { status: "error" } | { status: "done"; data: Data };

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "friends";
}

async function loadAll(): Promise<Data> {
  const [friends, requests] = await Promise.all([getFriends(), getFriendRequests()]);
  return { friends: friends.data, requests };
}

export function Friends() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get("tab"));

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Friend | null>(null);
  const inFlight = useRef(false);
  const { subscribe, markRequestRead, presenceVersion } = useNotifications();
  usePageTitle(t("friendsPage.title"));

  useEffect(() => {
    let current = true;
    setState(previous => previous.status === "done" ? previous : { status: "loading" });
    loadAll().then(
      (data) => current && setState({ status: "done", data }),
      () => current && setState(previous => previous.status === "done" ? previous : { status: "error" }),
    );
    return () => {
      current = false;
    };
  }, [attempt, presenceVersion]);

  const reload = useCallback(
    () => loadAll().then((data) => setState({ status: "done", data }), () => {}),
    [],
  );

  useEffect(
    () =>
      subscribe((change) => {
        if (change.type === "deleted" || change.notification.type.startsWith("friend_")) void reload();
      }),
    [subscribe, reload],
  );

  async function run(id: string, action: () => Promise<unknown>, done: string, variant: "success" | "info") {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusyId(id);
    try {
      await action();
      setRemoving(null);
      toast(done, variant);
    } catch (error) {
      const changed = error instanceof ApiError && (error.status === 404 || error.status === 409);
      toast(t(changed ? "friends.toast.changed" : "friends.toast.failed"), changed ? "info" : "error");
      setRemoving(null);
    }
    await reload();
    inFlight.current = false;
    setBusyId(null);
  }

  const counts =
    state.status === "done"
      ? {
          friends: state.data.friends.length,
          received: state.data.requests.incoming.length,
          sent: state.data.requests.outgoing.length,
        }
      : undefined;
  const items = TABS.map((id) => ({ id, label: t(`friendsPage.tabs.${id}`), count: counts?.[id] }));

  return (
    <Container className="py-10">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t("friendsPage.title")}</h1>
        <p className="mt-2 text-muted">{t("friendsPage.subtitle")}</p>

        <div className="mt-8">
          <Tabs items={items} value={tab} onChange={(next) => setParams(next === "friends" ? {} : { tab: next })}>
            {state.status === "loading" && (
              <div role="status" className="space-y-3">
                <span className="sr-only">{t("search.loading")}</span>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-[4.5rem] w-full rounded-card" />
                ))}
              </div>
            )}

            {state.status === "error" && (
              <EmptyState
                icon="close"
                title={t("search.error.title")}
                message={t("friendsPage.error")}
                action={
                  <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                    {t("search.error.retry")}
                  </Button>
                }
              />
            )}

            {state.status === "done" && tab === "friends" && (
              <List empty={state.data.friends.length === 0} tab="friends">
                {state.data.friends.map((friend) => (
                  <Row
                    key={friend.id}
                    person={friend}
                    online={friend.isOnline}
                    line={
                      friend.isOnline
                        ? t("common.online")
                        : t("friendsPage.since", { date: formatDate(friend.since, i18n.language) })
                    }
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyId !== null}
                      onClick={() => setRemoving(friend)}
                    >
                      {t("friends.remove")}
                    </Button>
                  </Row>
                ))}
              </List>
            )}

            {state.status === "done" && tab === "received" && (
              <List empty={state.data.requests.incoming.length === 0} tab="received">
                {state.data.requests.incoming.map((request) => (
                  <Row
                    key={request.id}
                    person={request.from}
                    line={
                      request.createdAt
                        ? t("friendsPage.receivedOn", { date: formatDate(request.createdAt, i18n.language) })
                        : undefined
                    }
                  >
                    <Button
                      size="sm"
                      disabled={busyId !== null}
                      onClick={() =>
                        run(
                          request.id,
                          async () => {
                            await acceptFriendRequest(request.id);
                            void markRequestRead(request.id);
                          },
                          t("friends.toast.accepted", { name: request.from.fullName }),
                          "success",
                        )
                      }
                    >
                      {busyId === request.id ? t("friends.sending") : t("friends.accept")}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyId !== null}
                      onClick={() =>
                        run(
                          request.id,
                          async () => {
                            await deleteFriendRequest(request.id);
                            void markRequestRead(request.id);
                          },
                          t("friends.toast.declined"),
                          "info",
                        )
                      }
                    >
                      {t("friends.decline")}
                    </Button>
                  </Row>
                ))}
              </List>
            )}

            {state.status === "done" && tab === "sent" && (
              <List empty={state.data.requests.outgoing.length === 0} tab="sent">
                {state.data.requests.outgoing.map((request) => (
                  <Row
                    key={request.id}
                    person={request.to}
                    line={
                      request.createdAt
                        ? t("friendsPage.sentOn", { date: formatDate(request.createdAt, i18n.language) })
                        : undefined
                    }
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyId !== null}
                      onClick={() =>
                        run(request.id, () => deleteFriendRequest(request.id), t("friends.toast.cancelled"), "info")
                      }
                    >
                      {busyId === request.id ? t("friends.sending") : t("friends.cancelRequest")}
                    </Button>
                  </Row>
                ))}
              </List>
            )}
          </Tabs>
        </div>
      </div>

      <Modal
        open={removing !== null}
        onClose={() => busyId === null && setRemoving(null)}
        title={removing ? t("friends.removeConfirm.title", { name: removing.fullName }) : ""}
        footer={
          removing && (
            <>
              <Button variant="secondary" disabled={busyId !== null} onClick={() => setRemoving(null)}>
                {t("bookingDetail.actions.keep")}
              </Button>
              <Button
                variant="danger"
                disabled={busyId !== null}
                onClick={() =>
                  run(
                    removing.id,
                    () => removeFriend(removing.id),
                    t("friends.toast.removed", { name: removing.fullName }),
                    "info",
                  )
                }
              >
                {busyId ? t("bookingDetail.actions.running") : t("friends.removeConfirm.confirm")}
              </Button>
            </>
          )
        }
      >
        {removing && t("friends.removeConfirm.message")}
      </Modal>
    </Container>
  );
}

function List({ empty, tab, children }: { empty: boolean; tab: Tab; children: ReactNode }) {
  const { t } = useTranslation();
  if (empty) {
    return (
      <EmptyState
        icon="user"
        title={t(`friendsPage.empty.${tab}.title`)}
        message={t(`friendsPage.empty.${tab}.text`)}
      />
    );
  }
  return <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">{children}</ul>;
}

function Row({
  person,
  online,
  line,
  children,
}: {
  person: FriendPerson;
  online?: boolean;
  line?: string;
  children: ReactNode;
}) {
  return (
    <li className="relative flex flex-wrap items-center gap-4 p-4 transition-colors hover:bg-sand/60">
      <Avatar name={person.fullName} src={person.avatarUrl} size="md" online={online} />
      <div className="min-w-0 flex-1 break-words">
        <Link
          to={`/users/${person.id}`}
          className="font-semibold after:absolute after:inset-0 focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand-500"
        >
          <bdi>{person.fullName}</bdi>
        </Link>
        {line && <p className={`mt-0.5 text-sm ${online ? "text-ok" : "text-muted"}`}>{line}</p>}
      </div>
      <div className="relative z-10 flex gap-2">{children}</div>
    </li>
  );
}
