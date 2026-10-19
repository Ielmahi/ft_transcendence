import type { AppNotification } from "../api/notifications";

/* New notifications, live, for the logged-in user. The server pushes
   { type: "notification.created", notification } to every open tab of the
   person it's for.

   The real connection, once the backend is wired (from its README):

     const url = new URL("/ws/notifications", location.href);
     url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
     const socket = new WebSocket(url, ["notifications", `auth.${getAccessToken()}`]);

   Same rules as the chat: the token in the protocol list, never in the
   URL; on close 1008 (token expired), refresh, reconnect and read the list
   again to catch what was missed.

   Fake for now: a BroadcastChannel carries the event between the tabs of
   this browser. */

const CHANNEL = "m3allem.fakeNotifications";

type NotificationEvent = { type: "notification.created"; notification: AppNotification };

/* Calls onCreated for each new notification of this user. Returns the
   function that closes the connection. */
export function connectNotifications(userId: string, onCreated: (notification: AppNotification) => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<NotificationEvent>) => {
    if (event.data?.type === "notification.created" && event.data.notification.userId === userId) {
      onCreated(event.data.notification);
    }
  };
  return () => channel.close();
}

/* Fake only: what the server does after saving a notification. */
export function fakeBroadcastNotification(notification: AppNotification): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage({ type: "notification.created", notification } satisfies NotificationEvent);
  channel.close();
}
