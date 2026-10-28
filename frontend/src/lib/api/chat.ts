import { api } from "./client";

/* The chat API (Boxee): backend/src/modules/chat. Live messages come over
   the WebSocket (lib/ws/chat.ts). */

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

/* GET /api/v1/chat/conversations — 200 { conversations }, newest activity
   first. Reading the list marks nothing as read. */
export async function getConversations(): Promise<{ conversations: Conversation[] }> {
  return api.get<{ conversations: Conversation[] }>("/chat/conversations");
}

/* GET /api/v1/chat/bookings/:bookingId/messages?limit=&cursor=
   200 { messages (oldest first), nextCursor } · 403 CHAT_ACCESS_DENIED */
export async function getMessages(
  bookingId: string,
  options: { cursor?: string; limit?: number } = {},
): Promise<MessagePage> {
  const query = new URLSearchParams({ limit: String(options.limit ?? HISTORY_LIMIT) });
  if (options.cursor) query.set("cursor", options.cursor);
  return api.get<MessagePage>(`/chat/bookings/${encodeURIComponent(bookingId)}/messages?${query}`);
}

/* POST /api/v1/chat/bookings/:bookingId/messages — body { text }
   201 { message } · 400 INVALID_MESSAGE · 403 CHAT_ACCESS_DENIED
   · 409 CHAT_CLOSED (the booking isn't accepted any more) */
export async function sendMessage(bookingId: string, text: string): Promise<{ message: ChatMessage }> {
  return api.post<{ message: ChatMessage }>(`/chat/bookings/${encodeURIComponent(bookingId)}/messages`, {
    text: text.trim(),
  });
}

/* POST /api/v1/chat/bookings/:bookingId/read — marks the other person's
   messages as read. 200 { updatedCount, readAt }. Best effort: a failure
   only means the "read" state waits for the next time. */
export async function markConversationRead(bookingId: string): Promise<void> {
  await api.post<unknown>(`/chat/bookings/${encodeURIComponent(bookingId)}/read`).catch(() => {});
}
