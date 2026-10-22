import { fakeBookingFor, fakeBookingsOf, fakeOtherParticipant } from "./bookings";
import { fakePerson } from "./users";
import { fakeNotify } from "./notificationStore";
import { fakeUserFromToken } from "./auth";
import { api } from "./client";
import { USE_FAKE_API } from "./config";
import { ApiError } from "./errors";
import { getAccessToken } from "./token";
import { fakeBroadcast } from "../ws/chat";

/* The chat API (Boxee): real routes (backend/src/modules/chat), or the
   in-browser fake when VITE_USE_FAKE_API=true (see config.ts). Same paths,
   fields and codes either way. */

/* One message, as the server saves and returns it. */
export type ChatMessage = {
  id: string;
  bookingId: string;
  senderId: string; // a user id: compare it with the logged-in user
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type MessagePage = {
  messages: ChatMessage[]; // oldest first, ready to display
  nextCursor: string | null; // pass it back to load older messages; null = the start
};

/* One line of the conversation list: a booking with its chat. */
export type Conversation = {
  bookingId: string;
  status: string;
  otherUser: { id: string; fullName: string; avatarUrl: string | null };
  unreadCount: number; // the other person's messages not read yet
  lastMessage: ChatMessage | null;
};

export const MESSAGE_MAX = 2000;
export const HISTORY_LIMIT = 50;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ---------------- fake data, removed once the API exists ---------------- */

const STORAGE_KEY = "m3allem.fakeMessages";

/* A conversation already going on the demo booking between Nadia (client)
   and Fatima (cleaner), so the chat isn't empty the first time. */
const DEMO_MESSAGES: ChatMessage[] = [
  demo("demo-msg-1", "u-provider", "Bonjour Nadia, merci pour la réservation ! Je confirme jeudi à 10h.", 26),
  demo("demo-msg-2", "u-customer", "Parfait, merci. Le code de la porte est 1234, c'est au 2e étage.", 25),
  demo("demo-msg-3", "u-provider", "Noté. Est-ce que je dois apporter les produits ?", 24),
];

function demo(id: string, senderId: string, body: string, hoursAgo: number): ChatMessage {
  return {
    id,
    bookingId: "demo-accepted",
    senderId,
    body,
    readAt: null,
    createdAt: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(),
  };
}

function readAll(): ChatMessage[] {
  try {
    return [...DEMO_MESSAGES, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")];
  } catch {
    return [...DEMO_MESSAGES];
  }
}

function save(message: ChatMessage): void {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...saved, message]));
  } catch {
    /* storage unavailable: the message won't survive a refresh */
  }
}

/* Who may do what. Boxee's server checks the participant; the status rules
   come from the blueprint: the chat opens once the cleaner accepts and
   becomes read-only once the job is done. */
function access(bookingId: string): { userId: string; canSend: boolean } {
  const user = fakeUserFromToken(getAccessToken());
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  const found = fakeBookingFor(bookingId);
  if (!found?.side) throw new ApiError(403, "CHAT_ACCESS_DENIED");
  const { status } = found.booking;
  if (status !== "accepted" && status !== "completed") throw new ApiError(409, "CHAT_NOT_OPEN");
  return { userId: user.id, canSend: status === "accepted" };
}

/* ---------------- the endpoints ---------------- */

/* GET /api/v1/chat/bookings/:bookingId/messages?limit=&cursor=
   200 { messages, nextCursor } · 403 CHAT_ACCESS_DENIED · 409 CHAT_NOT_OPEN
   Newest page first; each page comes back oldest first. */
async function fakeGetMessages(
  bookingId: string,
  options: { cursor?: string; limit?: number } = {},
): Promise<MessagePage> {
  await wait(350);
  access(bookingId);
  const limit = options.limit ?? HISTORY_LIMIT;

  const all = readAll()
    .filter((m) => m.bookingId === bookingId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  /* Everything before the cursor (older), or everything. */
  const end = options.cursor ? all.findIndex((m) => m.id === options.cursor) : all.length;
  if (end === -1) throw new ApiError(400, "INVALID_HISTORY_CURSOR");

  const start = Math.max(0, end - limit);
  const messages = all.slice(start, end);
  return { messages, nextCursor: start > 0 ? (messages[0]?.id ?? null) : null };
}

/* POST /api/v1/chat/bookings/:bookingId/messages — body { text }
   201 { message } · 400 INVALID_MESSAGE · 403 CHAT_ACCESS_DENIED · 409 CHAT_CLOSED
   The saved message is also pushed to every open socket of this booking,
   the sender's included: the screen ignores the copy it already has. */
async function fakeSendMessage(bookingId: string, text: string): Promise<{ message: ChatMessage }> {
  await wait(250);
  const { userId, canSend } = access(bookingId);
  if (!canSend) throw new ApiError(409, "CHAT_CLOSED");

  const body = text.trim();
  if (!body || body.length > MESSAGE_MAX) throw new ApiError(400, "INVALID_MESSAGE");

  const message: ChatMessage = {
    id: crypto.randomUUID(),
    bookingId,
    senderId: userId,
    body,
    readAt: null,
    createdAt: new Date().toISOString(),
  };
  save(message);
  const found = fakeBookingFor(bookingId);
  const user = fakeUserFromToken(getAccessToken());
  if (found?.side && user) {
    fakeNotify(fakeOtherParticipant(found.booking, found.side), "message_received", {
      bookingId,
      actorName: user.fullName,
    });
  }
  fakeBroadcast(message);
  return { message };
}

/* GET /api/v1/chat/conversations — 200 { conversations }
   Accepted bookings, and older ones that have messages; newest activity first. */
async function fakeGetConversations(): Promise<{ conversations: Conversation[] }> {
  await wait(300);
  const user = fakeUserFromToken(getAccessToken());
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  const messages = readAll();
  const conversations = fakeBookingsOf(user.id).flatMap(({ booking, side }): Conversation[] => {
    const mine = messages.filter((m) => m.bookingId === booking.id);
    if (booking.status !== "accepted" && mine.length === 0) return [];
    const otherId = fakeOtherParticipant(booking, side);
    const other = otherId ? fakePerson(otherId) : null;
    return [
      {
        bookingId: booking.id,
        status: booking.status,
        otherUser: { id: otherId ?? "", fullName: other?.fullName ?? "—", avatarUrl: other?.avatarUrl ?? null },
        unreadCount: 0,
        lastMessage: mine.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] ?? null,
      },
    ];
  });
  conversations.sort(
    (a, b) => Date.parse(b.lastMessage?.createdAt ?? "0") - Date.parse(a.lastMessage?.createdAt ?? "0"),
  );
  return { conversations };
}

/* ---------------- the real endpoints ---------------- */

/* GET /api/v1/chat/conversations — 200 { conversations }, newest activity
   first. Reading the list marks nothing as read. */
export async function getConversations(): Promise<{ conversations: Conversation[] }> {
  if (USE_FAKE_API) return fakeGetConversations();
  return api.get<{ conversations: Conversation[] }>("/chat/conversations");
}

/* GET /api/v1/chat/bookings/:bookingId/messages?limit=&cursor=
   200 { messages (oldest first), nextCursor } · 403 CHAT_ACCESS_DENIED */
export async function getMessages(
  bookingId: string,
  options: { cursor?: string; limit?: number } = {},
): Promise<MessagePage> {
  if (USE_FAKE_API) return fakeGetMessages(bookingId, options);
  const query = new URLSearchParams({ limit: String(options.limit ?? HISTORY_LIMIT) });
  if (options.cursor) query.set("cursor", options.cursor);
  return api.get<MessagePage>(`/chat/bookings/${encodeURIComponent(bookingId)}/messages?${query}`);
}

/* POST /api/v1/chat/bookings/:bookingId/messages — body { text }
   201 { message } · 400 INVALID_MESSAGE · 403 CHAT_ACCESS_DENIED
   · 409 CHAT_CLOSED (the booking isn't accepted any more) */
export async function sendMessage(bookingId: string, text: string): Promise<{ message: ChatMessage }> {
  if (USE_FAKE_API) return fakeSendMessage(bookingId, text);
  return api.post<{ message: ChatMessage }>(`/chat/bookings/${encodeURIComponent(bookingId)}/messages`, {
    text: text.trim(),
  });
}

/* POST /api/v1/chat/bookings/:bookingId/read — marks the other person's
   messages as read. 200 { updatedCount, readAt }. Best effort: a failure
   only means the "read" state waits for the next time. */
export async function markConversationRead(bookingId: string): Promise<void> {
  if (USE_FAKE_API) return;
  await api.post<unknown>(`/chat/bookings/${encodeURIComponent(bookingId)}/read`).catch(() => {});
}
