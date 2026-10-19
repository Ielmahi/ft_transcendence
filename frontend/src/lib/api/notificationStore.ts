import type { AppNotification } from "./notifications";
import { fakeBroadcastNotification } from "../ws/notifications";

/* Fake only, removed once the API exists: notifications, kept in
   localStorage. On the real server, the booking (or message, review…) and
   its notification are saved in the same transaction, then pushed live. The
   other fakes call fakeNotify() at those same moments. */

const STORAGE_KEY = "m3allem.fakeNotifications";
const HOUR = 3_600_000;

function demo(
  id: string,
  userId: string,
  type: string,
  payload: Record<string, unknown>,
  hoursAgo: number,
  read: boolean,
): AppNotification {
  const createdAt = new Date(Date.now() - hoursAgo * HOUR).toISOString();
  return { id, userId, type, payload, readAt: read ? createdAt : null, createdAt };
}

/* What the two demo accounts find on their first visit. */
const DEMO_NOTIFICATIONS: AppNotification[] = [
  // Nadia, the demo client
  demo("demo-n-1", "u-customer", "friend_request", { requestId: "demo-friend-2", userId: "c-sara", actorName: "Sara Mernissi" }, 48, false),
  demo("demo-n-2", "u-customer", "message_received", { bookingId: "demo-accepted", actorName: "Fatima Zahra" }, 24, false),
  demo("demo-n-3", "u-customer", "booking_accepted", { bookingId: "demo-accepted", actorName: "Fatima Zahra" }, 30, false),
  demo("demo-n-4", "u-customer", "booking_completed", { bookingId: "demo-completed", actorName: "Youssef Alami" }, 120, true),
  demo("demo-n-5", "u-customer", "booking_declined", { bookingId: "demo-declined", actorName: "Khadija Amrani" }, 150, true),
  // Fatima, the demo cleaner
  demo("demo-n-6", "u-provider", "booking_requested", { bookingId: "demo-request-2", actorName: "Adil Kabbaj" }, 5, false),
  demo("demo-n-7", "u-provider", "booking_requested", { bookingId: "demo-request-1", actorName: "Sara Mernissi" }, 20, false),
  demo("demo-n-8", "u-provider", "review_received", { bookingId: "demo-done-1", rating: 5, actorName: "Rim Tahiri" }, 190, true),
];

type Saved = { rows: AppNotification[] };

function readSaved(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return saved && Array.isArray(saved.rows) ? saved : { rows: [] };
  } catch {
    return { rows: [] };
  }
}

function write(saved: Saved): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    /* storage unavailable: the change won't survive a refresh */
  }
}

/* Newest first. A saved copy wins over the demo of the same id (a demo
   notification marked read stays read). */
export function readNotifications(): AppNotification[] {
  const { rows } = readSaved();
  const ids = new Set(rows.map((r) => r.id));
  return [...DEMO_NOTIFICATIONS.filter((d) => !ids.has(d.id)), ...rows].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id),
  );
}

export function saveNotifications(changed: AppNotification[]): void {
  const saved = readSaved();
  const ids = new Set(changed.map((n) => n.id));
  write({ rows: [...saved.rows.filter((r) => !ids.has(r.id)), ...changed] });
}

/* Saves a notification for someone, and pushes it live to their open tabs.
   A null recipient (a demo cleaner with no account) gets nothing. */
export function fakeNotify(userId: string | null, type: string, payload: Record<string, unknown>): void {
  if (!userId) return;
  const notification: AppNotification = {
    id: crypto.randomUUID(),
    userId,
    type,
    payload,
    readAt: null,
    createdAt: new Date().toISOString(),
  };
  saveNotifications([notification]);
  fakeBroadcastNotification(notification);
}
