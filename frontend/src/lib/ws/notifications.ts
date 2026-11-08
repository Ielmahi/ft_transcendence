import type { AppNotification } from "../api/notifications";
import { openSocket } from "./socket";

export type NotificationEvents = {
  onCreated: (notification: AppNotification) => void;
  onDeleted: (notificationId: string) => void;
  onChatUpdated: (bookingId: string) => void;
  onPresenceChanged: () => void;
  onReconnect: () => void;
};

export function connectNotifications(events: NotificationEvents): () => void {
  return openSocket({
    path: "/ws/notifications",
    protocol: "notifications",
    onReconnect: events.onReconnect,
    onEvent: (event) => {
      if (event.type === "notification.created") events.onCreated(event.notification as AppNotification);
      else if (event.type === "notification.deleted") events.onDeleted(String(event.notificationId));
      else if (event.type === "chat.updated") events.onChatUpdated(String(event.bookingId));
      else if (event.type === "presence.updated" || event.type === "notifications.connected") events.onPresenceChanged();
    },
  });
}
