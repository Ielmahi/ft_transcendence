import { api } from "./client";

export type AppNotification = {
  id: string;
  userId: string;
  type: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPage = {
  notifications: AppNotification[];
  nextCursor: string | null;
  unreadTotal: number;
};

export const NOTIFICATIONS_LIMIT = 20;

export async function getNotifications(
  options: { cursor?: string; limit?: number; unread?: boolean } = {},
): Promise<NotificationPage> {
  const query = new URLSearchParams({ limit: String(options.limit ?? NOTIFICATIONS_LIMIT) });
  if (options.cursor) query.set("cursor", options.cursor);
  if (options.unread) query.set("unread", "true");
  return api.get<NotificationPage>(`/notifications?${query}`);
}

export async function markNotificationRead(id: string): Promise<{ notification: AppNotification }> {
  return api.patch<{ notification: AppNotification }>(`/notifications/${encodeURIComponent(id)}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.post<void>("/notifications/read-all");
}
