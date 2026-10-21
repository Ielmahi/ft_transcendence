import type { TFunction } from "i18next";
import type { IconName } from "../../components/ui/Icon";
import type { AppNotification } from "../api/notifications";

/* What a notification says, where it leads, and its icon, from its type and
   payload alone: no extra request per row. An unknown type (added on the
   server later) still shows something sensible instead of breaking. */

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function describeNotification(
  notification: AppNotification,
  t: TFunction,
): { message: string; href: string; icon: IconName } {
  const { type, payload } = notification;
  const name = text(payload.actorName) ?? t("notifications.someone");
  const bookingId = text(payload.bookingId);
  const userId = text(payload.userId);
  const known = t(`notifications.types.${type}`, { name, rating: payload.rating, defaultValue: "" });
  const message = known || t("notifications.generic");

  if (type === "friend_request") return { message, href: "/friends?tab=received", icon: "user" };
  if (type === "friend_accepted") return { message, href: userId ? `/users/${userId}` : "/friends", icon: "user" };
  /* Neutral on purpose: "you are no longer friends", never "X removed you". */
  if (type === "friend_removed") return { message, href: userId ? `/users/${userId}` : "/friends", icon: "user" };
  if (type === "message_received") return { message, href: bookingId ? `/bookings/${bookingId}` : "/dashboard", icon: "chat" };
  if (type === "review_received") return { message, href: bookingId ? `/bookings/${bookingId}` : "/dashboard", icon: "star" };
  if (type.startsWith("booking_")) {
    return { message, href: bookingId ? `/bookings/${bookingId}` : "/dashboard", icon: "calendar" };
  }
  return { message, href: "/notifications", icon: "bell" };
}
