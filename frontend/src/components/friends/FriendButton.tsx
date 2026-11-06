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
import { useNotifications } from "../../lib/notifications/NotificationsProvider";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";

type FriendState = Pick<PublicUser, "friendship" | "friendRequestId">;

type Props = {
  user: PublicUser;
  onChange: (next: FriendState) => void;
  onStale: () => Promise<void>;
  variant?: "primary" | "secondary";
  compact?: boolean;
};

type Action = "add" | "cancel" | "accept" | "decline" | "remove";

export function FriendButton({ user, onChange, onStale, variant = "primary", compact = false }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const { markRequestRead } = useNotifications();
  const [running, setRunning] = useState<Action | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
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
        if (status === "accepted") {
          void markRequestRead(id);
          onChange({ friendship: "friends", friendRequestId: null });
          toast(t("friends.toast.accepted", { name }), "success");
        } else {
          onChange({ friendship: "pending_sent", friendRequestId: id });
          toast(t("friends.toast.sent", { name }), "success");
        }
      } else if (action === "accept" && requestId) {
        await acceptFriendRequest(requestId);
        void markRequestRead(requestId);
        onChange({ friendship: "friends", friendRequestId: null });
        toast(t("friends.toast.accepted", { name }), "success");
      } else if ((action === "cancel" || action === "decline") && requestId) {
        await deleteFriendRequest(requestId);
        if (action === "decline") void markRequestRead(requestId);
        onChange({ friendship: "none", friendRequestId: null });
        toast(t(action === "cancel" ? "friends.toast.cancelled" : "friends.toast.declined"), "info");
      } else if (action === "remove") {
        await removeFriend(user.id);
        setConfirmRemove(false);
        onChange({ friendship: "none", friendRequestId: null });
        toast(t("friends.toast.removed", { name }), "info");
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === "FRIENDSHIP_ROLE_NOT_ALLOWED") {
        toast(t("errors.FRIENDSHIP_ROLE_NOT_ALLOWED"), "error");
        setConfirmRemove(false);
        return;
      }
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
  const size = compact ? "sm" : "md";
  const chipHeight = compact ? "h-9" : "h-11";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {user.friendship === "none" && (
        <Button variant={variant} size={size} disabled={busy} onClick={() => run("add")}>
          <Icon name="user" className="h-5 w-5" />
          {running === "add" ? t("friends.sending") : t("friends.add")}
        </Button>
      )}

      {user.friendship === "pending_sent" && (
        <>
          <span className={`inline-flex ${chipHeight} items-center gap-2 rounded-field bg-sand px-4 text-sm font-medium text-muted`}>
            <Icon name="clock" className="h-4 w-4" />
            {t("friends.requestSent")}
          </span>
          <Button variant="ghost" size={size} disabled={busy} onClick={() => run("cancel")}>
            {t("friends.cancelRequest")}
          </Button>
        </>
      )}

      {user.friendship === "pending_received" && (
        <>
          <Button variant={variant} size={size} disabled={busy} onClick={() => run("accept")}>
            {running === "accept" ? t("friends.sending") : t("friends.accept")}
          </Button>
          <Button variant="secondary" size={size} disabled={busy} onClick={() => run("decline")}>
            {t("friends.decline")}
          </Button>
        </>
      )}

      {user.friendship === "friends" && (
        <>
          <span className={`inline-flex ${chipHeight} items-center gap-2 rounded-field bg-brand-50 px-4 text-sm font-medium text-brand-700`}>
            <Icon name="check" className="h-4 w-4" />
            {t("friends.friends")}
          </span>
          <Button variant="ghost" size={size} disabled={busy} onClick={() => setConfirmRemove(true)}>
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
