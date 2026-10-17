import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../../lib/api/errors";
import {
  acceptFriendRequest,
  deleteFriendRequest,
  removeFriend,
  sendFriendRequest,
} from "../../lib/api/friends";
import type { PublicUser } from "../../lib/api/users";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";

/* The friend button of a profile. What it offers depends on where the two
   people stand (friendship, from the server):
     none             → Add friend
     pending_sent     → Request sent · Cancel
     pending_received → Accept · Decline
     friends          → Friends · Remove (asks first)
   Each answer of the server says the new state, so it is shown at once,
   with no "back to Add friend" blink while the page reads the profile again.
   Only when the server refuses (things changed meanwhile: they accepted,
   cancelled…) does the page read the profile again. */

type FriendState = Pick<PublicUser, "friendship" | "friendRequestId">;

type Props = {
  user: PublicUser;
  /* The new state, straight from the server's answer. */
  onChange: (next: FriendState) => void;
  /* Something changed elsewhere: read the profile again. The button stays
     disabled until it's done, so it never offers a stale action. */
  onStale: () => Promise<void>;
};

type Action = "add" | "cancel" | "accept" | "decline" | "remove";

export function FriendButton({ user, onChange, onStale }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const [running, setRunning] = useState<Action | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  /* Blocks a second click at once. `disabled` only applies at the next
     render, so a fast double click would otherwise send two requests. */
  const inFlight = useRef(false);
  const name = user.fullName;
  const requestId = user.friendRequestId;

  async function run(action: Action) {
    if (inFlight.current) return;
    inFlight.current = true;
    setRunning(action);
    try {
      if (action === "add") {
        const { id, status } = await sendFriendRequest(user.id);
        /* They had already asked: adding them accepted their request. */
        if (status === "accepted") {
          onChange({ friendship: "friends", friendRequestId: null });
          toast(t("friends.toast.accepted", { name }), "success");
        } else {
          onChange({ friendship: "pending_sent", friendRequestId: id });
          toast(t("friends.toast.sent", { name }), "success");
        }
      } else if (action === "accept" && requestId) {
        await acceptFriendRequest(requestId);
        onChange({ friendship: "friends", friendRequestId: null });
        toast(t("friends.toast.accepted", { name }), "success");
      } else if ((action === "cancel" || action === "decline") && requestId) {
        await deleteFriendRequest(requestId);
        onChange({ friendship: "none", friendRequestId: null });
        toast(t(action === "cancel" ? "friends.toast.cancelled" : "friends.toast.declined"), "info");
      } else if (action === "remove") {
        await removeFriend(user.id);
        setConfirmRemove(false);
        onChange({ friendship: "none", friendRequestId: null });
        toast(t("friends.toast.removed", { name }), "info");
      }
    } catch (error) {
      /* 404 / 409: things changed meanwhile (they accepted, cancelled…). */
      const changed = error instanceof ApiError && (error.status === 404 || error.status === 409);
      toast(t(changed ? "friends.toast.changed" : "friends.toast.failed"), changed ? "info" : "error");
      setConfirmRemove(false);
      await onStale();
    } finally {
      inFlight.current = false;
      setRunning(null);
    }
  }

  const busy = running !== null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {user.friendship === "none" && (
        <Button disabled={busy} onClick={() => run("add")}>
          <Icon name="user" className="h-5 w-5" />
          {running === "add" ? t("friends.sending") : t("friends.add")}
        </Button>
      )}

      {user.friendship === "pending_sent" && (
        <>
          <span className="inline-flex h-11 items-center gap-2 rounded-field bg-sand px-4 text-sm font-medium text-muted">
            <Icon name="clock" className="h-4 w-4" />
            {t("friends.requestSent")}
          </span>
          <Button variant="ghost" disabled={busy} onClick={() => run("cancel")}>
            {t("friends.cancelRequest")}
          </Button>
        </>
      )}

      {user.friendship === "pending_received" && (
        <>
          <Button disabled={busy} onClick={() => run("accept")}>
            {running === "accept" ? t("friends.sending") : t("friends.accept")}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => run("decline")}>
            {t("friends.decline")}
          </Button>
        </>
      )}

      {user.friendship === "friends" && (
        <>
          <span className="inline-flex h-11 items-center gap-2 rounded-field bg-brand-50 px-4 text-sm font-medium text-brand-700">
            <Icon name="check" className="h-4 w-4" />
            {t("friends.friends")}
          </span>
          <Button variant="ghost" disabled={busy} onClick={() => setConfirmRemove(true)}>
            {t("friends.remove")}
          </Button>
        </>
      )}

      <Modal
        open={confirmRemove}
        onClose={() => !busy && setConfirmRemove(false)}
        title={t("friends.removeConfirm.title", { name })}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirmRemove(false)}>
              {t("bookingDetail.actions.keep")}
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => run("remove")}>
              {running === "remove" ? t("bookingDetail.actions.running") : t("friends.removeConfirm.confirm")}
            </Button>
          </>
        }
      >
        {t("friends.removeConfirm.message", { name })}
      </Modal>
    </div>
  );
}
