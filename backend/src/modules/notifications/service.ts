import { db } from "../../lib/db.ts";
import type { Prisma } from "../../generated/prisma/client.js";
import { withActorNames } from "./actors.ts";

const uuidFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface NotificationListOptions {
  limit?: number;
  cursor?: string;
  unread?: boolean;
}

export class NotificationListError extends Error {
  readonly code: "INVALID_USER_ID" | "INVALID_NOTIFICATION_LIMIT" | "INVALID_NOTIFICATION_CURSOR";

  constructor(code: NotificationListError["code"], message: string) {
    super(message);
    this.name = "NotificationListError";
    this.code = code;
  }
}

export async function getNotifications(
  userId: string,
  options: NotificationListOptions = {}
) {
  if (typeof userId !== "string" || !uuidFormat.test(userId)) {
    throw new NotificationListError("INVALID_USER_ID", "A valid user ID is required");
  }

  let limit = options.limit;
  const cursor = options.cursor;

  if (limit === undefined) {
    limit = 50;
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new NotificationListError("INVALID_NOTIFICATION_LIMIT", "Notification limit must be an integer between 1 and 100");
  }

  if (cursor !== undefined) {
    if (typeof cursor !== "string" || !uuidFormat.test(cursor)) {
      throw new NotificationListError("INVALID_NOTIFICATION_CURSOR", "Invalid notification cursor");
    }

    const cursorNotification = await db.notification.findFirst({
      where: { id: cursor, userId },
      select: { id: true }
    });

    if (cursorNotification === null) {
      throw new NotificationListError("INVALID_NOTIFICATION_CURSOR", "Invalid notification cursor");
    }
  }

  const query: Prisma.NotificationFindManyArgs = {
    where: { userId, ...(options.unread ? { readAt: null } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1
  };

  if (cursor !== undefined) {
    query.cursor = { id: cursor };
    query.skip = 1;
  }

  const [rows, unreadTotal] = await Promise.all([
    db.notification.findMany(query),
    db.notification.count({ where: { userId, readAt: null } })
  ]);
  const notifications = await withActorNames(rows.slice(0, limit));
  const hasMore = rows.length > limit;

  let nextCursor: string | null = null;
  const lastNotification = notifications[notifications.length - 1];

  if (hasMore && lastNotification !== undefined) {
    nextCursor = lastNotification.id;
  }

  return { notifications, nextCursor, unreadTotal };
}

export class NotificationReadError extends Error {
  readonly code: "INVALID_USER_ID" | "INVALID_NOTIFICATION_ID" | "NOTIFICATION_NOT_FOUND";

  constructor(code: NotificationReadError["code"], message: string) {
    super(message);
    this.name = "NotificationReadError";
    this.code = code;
  }
}

export async function markNotificationAsRead(userId: string, notificationId: string) {
  if (typeof userId !== "string" || !uuidFormat.test(userId)) {
    throw new NotificationReadError("INVALID_USER_ID", "A valid user ID is required");
  }
  if (typeof notificationId !== "string" || !uuidFormat.test(notificationId)) {
    throw new NotificationReadError("INVALID_NOTIFICATION_ID", "Notification ID must be a valid UUID");
  }

  return await db.$transaction(async tx => {
    await tx.notification.updateMany({
      where: { id: notificationId, userId, readAt: null },
      data: { readAt: new Date() }
    });

    const notification = await tx.notification.findFirst({
      where: { id: notificationId, userId }
    });

    if (notification === null) {
      throw new NotificationReadError("NOTIFICATION_NOT_FOUND", "Notification not found");
    }

    return notification;
  });
}

export async function markAllNotificationsAsRead(userId: string) {
  if (typeof userId !== "string" || !uuidFormat.test(userId)) {
    throw new NotificationReadError("INVALID_USER_ID", "A valid user ID is required");
  }
  return db.notification.updateMany({
    where: { userId, readAt: null }, data: { readAt: new Date() }
  });
}
