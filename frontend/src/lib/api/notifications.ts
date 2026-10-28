import { api } from "./client";

/* The notifications API (Boxee): backend/src/modules/notifications. New
   ones arrive live over the WebSocket (lib/ws/notifications.ts). */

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

/* GET /api/v1/notifications?limit=&cursor=&unread=true */
export async function getNotifications(
  options: { cursor?: string; limit?: number; unread?: boolean } = {},
): Promise<NotificationPage> {
  const query = new URLSearchParams({ limit: String(options.limit ?? NOTIFICATIONS_LIMIT) });
  if (options.cursor) query.set("cursor", options.cursor);
  if (options.unread) query.set("unread", "true");
  return api.get<NotificationPage>(`/notifications?${query}`);
}

/* PATCH /api/v1/notifications/:id/read — 200 { notification } */
export async function markNotificationRead(id: string): Promise<{ notification: AppNotification }> {
  return api.patch<{ notification: AppNotification }>(`/notifications/${encodeURIComponent(id)}/read`);
}

/* POST /api/v1/notifications/read-all — 204 */
export async function markAllNotificationsRead(): Promise<void> {
  await api.post<void>("/notifications/read-all");
}
