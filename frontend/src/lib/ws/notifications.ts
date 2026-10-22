import type { AppNotification } from "../api/notifications";
import { USE_FAKE_API } from "../api/config";
import { openSocket } from "./socket";

/* Live notifications for the logged-in user (Boxee's /ws/notifications):

   - { type: "notification.created", notification }: a new one, saved;
   - { type: "notification.deleted", notificationId }: a friend request was
     cancelled, its notification is gone;
   - { type: "chat.updated", bookingId }: a message was sent or read in one
     of my bookings; not a notification, only a hint for the conversation
     list to reload.

   While this socket is open the user counts as online (Boxee's presence):
   that's what friends and profiles show.

   With VITE_USE_FAKE_API=true, a BroadcastChannel carries the same events
   between the tabs of this browser. */

export type NotificationEvents = {
  onCreated: (notification: AppNotification) => void;
  onDeleted: (notificationId: string) => void;
  onChatUpdated: (bookingId: string) => void;
  /* After a reconnection: reload what was missed. */
  onReconnect: () => void;
};

const CHANNEL = "m3allem.fakeNotifications";
const CHAT_CHANNEL = "m3allem.fakeChat"; // see ws/chat.ts

type FakeEvent = { type: "notification.created"; notification: AppNotification };

/* Returns the function that closes the connection. */
export function connectNotifications(userId: string, events: NotificationEvents): () => void {
  if (USE_FAKE_API) return connectFake(userId, events);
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

function connectFake(userId: string, events: NotificationEvents): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<FakeEvent>) => {
    if (event.data?.type === "notification.created" && event.data.notification.userId === userId) {
      events.onCreated(event.data.notification);
    }
  };
  /* Any new message: the list reloads and keeps only this user's bookings. */
  const chat = new BroadcastChannel(CHAT_CHANNEL);
  chat.onmessage = (event: MessageEvent<{ type?: string; bookingId?: string }>) => {
    if (event.data?.type === "chat.message" && event.data.bookingId) events.onChatUpdated(event.data.bookingId);
  };
  return () => {
    channel.close();
    chat.close();
  };
}

/* Fake only: what the server does after saving a notification. */
export function fakeBroadcastNotification(notification: AppNotification): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage({ type: "notification.created", notification } satisfies FakeEvent);
  channel.close();
}
