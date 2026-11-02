import { db } from "../../lib/db.ts";
import type { Notification } from "../../generated/prisma/client.js";

// Older booking notifications use customerId; newer events use actorId.
// Resolve names in one query, not one query for every notification row.
export async function withActorNames(notifications: Notification[]) {
  const actors = notifications.map(notification => {
    const payload = notification.payload;
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) return null;
    if (typeof payload.actorName === "string") return null;
    const id = payload.actorId ?? payload.customerId;
    return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
  });
  const ids = [...new Set(actors.filter((id): id is string => id !== null))];
  if (ids.length === 0) return notifications;

  const users = await db.user.findMany({
    where: { id: { in: ids } }, select: { id: true, fullName: true }
  });
  const names = new Map(users.map(user => [user.id.toLowerCase(), user.fullName]));
  return notifications.map((notification, index) => {
    const actorId = actors[index];
    if (!actorId) return notification;
    return { ...notification, payload: {
      ...notification.payload as Record<string, unknown>,
      actorName: names.get(actorId.toLowerCase()) ?? null
    } };
  });
}
