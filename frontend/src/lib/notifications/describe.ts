import type { TFunction } from "i18next";
import type { IconName } from "../../components/ui/Icon";
import type { AppNotification } from "../api/notifications";

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function bookingIdOf(notification: AppNotification): string | null {
  const { type, payload } = notification;
  return type.startsWith("booking_") || type === "review_received" ? text(payload.bookingId) : null;
}

export function friendIdOf(notification: AppNotification): string | null {
  const { type, payload } = notification;
  return type.startsWith("friend_") ? (text(payload.actorId) ?? text(payload.userId)) : null;
}

export function describeNotification(
  notification: AppNotification,
  t: TFunction,
): { message: string; href: string; icon: IconName } {
  const { type, payload } = notification;
  const name = text(payload.actorName) ?? t("notifications.someone");
  const bookingId = text(payload.bookingId);
  const userId = text(payload.userId) ?? text(payload.actorId);
  const known = t(`notifications.types.${type}`, { name, rating: payload.rating, defaultValue: "" });
  const message = known || t("notifications.generic");

  if (type === "friend_request") return { message, href: "/friends?tab=received", icon: "user" };
  if (type === "friend_accepted") return { message, href: userId ? `/users/${userId}` : "/friends", icon: "user" };
  if (type === "friend_removed") return { message, href: userId ? `/users/${userId}` : "/friends", icon: "user" };
  if (type === "message_received") return { message, href: bookingId ? `/bookings/${bookingId}` : "/dashboard", icon: "chat" };
  if (type === "review_received") return { message, href: bookingId ? `/bookings/${bookingId}` : "/dashboard", icon: "star" };
  if (type.startsWith("booking_")) {
    return { message, href: bookingId ? `/bookings/${bookingId}` : "/dashboard", icon: "calendar" };
  }
  return { message, href: "/notifications", icon: "bell" };
}
