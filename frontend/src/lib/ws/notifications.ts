import type { AppNotification } from "../api/notifications";
import { openSocket } from "./socket";

/* Live notifications for the logged-in user (Boxee's /ws/notifications):

   - { type: "notification.created", notification }: a new one, saved;
   - { type: "notification.deleted", notificationId }: a friend request was
     cancelled, its notification is gone;
   - { type: "chat.updated", bookingId }: a message was sent or read in one
     of my bookings; not a notification, only a hint for the conversation
     list to reload.

   While this socket is open the user counts as online (Boxee's presence):
   that's what friends and profiles show. */

export type NotificationEvents = {
  onCreated: (notification: AppNotification) => void;
  onDeleted: (notificationId: string) => void;
  onChatUpdated: (bookingId: string) => void;
  /* After a reconnection: reload what was missed. */
  onReconnect: () => void;
};

/* Returns the function that closes the connection. */
export function connectNotifications(events: NotificationEvents): () => void {
  return openSocket({
    path: "/ws/notifications",
    protocol: "notifications",
    onReconnect: events.onReconnect,
    onEvent: (event) => {
      if (event.type === "notification.created") events.onCreated(event.notification as AppNotification);
      else if (event.type === "notification.deleted") events.onDeleted(String(event.notificationId));
      else if (event.type === "chat.updated") events.onChatUpdated(String(event.bookingId));
    },
  });
}
