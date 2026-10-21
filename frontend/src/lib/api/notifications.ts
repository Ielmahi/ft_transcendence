import { fakeUserFromToken } from "./auth";
import { api } from "./client";
import { USE_FAKE_API } from "./config";
import { ApiError } from "./errors";
import { readNotifications, saveNotifications } from "./notificationStore";
import { getAccessToken } from "./token";

/* The notifications API (Boxee): real routes (backend/src/modules/
   notifications), or the in-browser fake when VITE_USE_FAKE_API=true (see
   config.ts). Same paths, fields and codes either way. */

/* One notification. type + payload are enough to write the text and the
   link (see lib/notifications/describe.ts). */
export type AppNotification = {
  id: string;
  userId: string;
  type: string; // "booking_requested", "message_received", "friend_request"…
  payload: Record<string, unknown>; // bookingId, actorName, rating, requestId…
  readAt: string | null; // null = unread
  createdAt: string;
};

export type NotificationPage = {
  notifications: AppNotification[]; // newest first
  nextCursor: string | null; // pass it back for the next page; null = the end
  unreadTotal: number; // all unread, not only this page
};

export const NOTIFICATIONS_LIMIT = 20;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function me(): string {
  const user = fakeUserFromToken(getAccessToken());
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  return user.id;
}

/* GET /api/v1/notifications?limit=&cursor=&unread=true
   200 { notifications, nextCursor, unreadTotal } · 400 INVALID_NOTIFICATION_REQUEST
   Reading the list never marks anything as read. */
async function fakeGetNotifications(
  options: { cursor?: string; limit?: number; unread?: boolean } = {},
): Promise<NotificationPage> {
  await wait(350);
  const myId = me();
  const limit = options.limit ?? NOTIFICATIONS_LIMIT;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new ApiError(400, "INVALID_NOTIFICATION_REQUEST");

  const mine = readNotifications().filter((n) => n.userId === myId);
  const list = options.unread ? mine.filter((n) => n.readAt === null) : mine;
  const start = options.cursor ? list.findIndex((n) => n.id === options.cursor) + 1 : 0;
  if (options.cursor && start === 0) throw new ApiError(400, "INVALID_NOTIFICATION_REQUEST");

  const notifications = list.slice(start, start + limit);
  const last = notifications.at(-1);
  return {
    notifications,
    nextCursor: start + limit < list.length && last ? last.id : null,
    unreadTotal: mine.filter((n) => n.readAt === null).length,
  };
}

/* PATCH /api/v1/notifications/:id/read — 200 { notification }
   404 NOTIFICATION_NOT_FOUND (missing, or someone else's). Calling it again
   keeps the first read time. */
async function fakeMarkNotificationRead(id: string): Promise<{ notification: AppNotification }> {
  await wait(200);
  const myId = me();
  const found = readNotifications().find((n) => n.id === id && n.userId === myId);
  if (!found) throw new ApiError(404, "NOTIFICATION_NOT_FOUND");
  const notification = found.readAt ? found : { ...found, readAt: new Date().toISOString() };
  saveNotifications([notification]);
  return { notification };
}

/* POST /api/v1/notifications/read-all — 204. From the blueprint; the real
   API doesn't have it yet. */
async function fakeMarkAllNotificationsRead(): Promise<void> {
  await wait(300);
  const myId = me();
  const now = new Date().toISOString();
  saveNotifications(
    readNotifications()
      .filter((n) => n.userId === myId && n.readAt === null)
      .map((n) => ({ ...n, readAt: now })),
  );
}

/* ---------------- the real endpoints ---------------- */

/* GET /api/v1/notifications?limit=&cursor=&unread=true */
export async function getNotifications(
  options: { cursor?: string; limit?: number; unread?: boolean } = {},
): Promise<NotificationPage> {
  if (USE_FAKE_API) return fakeGetNotifications(options);
  const query = new URLSearchParams({ limit: String(options.limit ?? NOTIFICATIONS_LIMIT) });
  if (options.cursor) query.set("cursor", options.cursor);
  if (options.unread) query.set("unread", "true");
  return api.get<NotificationPage>(`/notifications?${query}`);
}

/* PATCH /api/v1/notifications/:id/read — 200 { notification } */
export async function markNotificationRead(id: string): Promise<{ notification: AppNotification }> {
  if (USE_FAKE_API) return fakeMarkNotificationRead(id);
  return api.patch<{ notification: AppNotification }>(`/notifications/${encodeURIComponent(id)}/read`);
}

/* POST /api/v1/notifications/read-all — 204 */
export async function markAllNotificationsRead(): Promise<void> {
  if (USE_FAKE_API) return fakeMarkAllNotificationsRead();
  await api.post<void>("/notifications/read-all");
}
