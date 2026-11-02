import { api } from "./client";

export type ChatMessage = {
  id: string;
  bookingId: string;
  senderId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type MessagePage = {
  messages: ChatMessage[];
  nextCursor: string | null;
};

export type Conversation = {
  bookingId: string;
  status: string;
  otherUser: { id: string; fullName: string; avatarUrl: string | null };
  unreadCount: number;
  lastMessage: ChatMessage | null;
};

export const MESSAGE_MAX = 2000;
export const HISTORY_LIMIT = 50;

export async function getConversations(): Promise<{ conversations: Conversation[] }> {
  return api.get<{ conversations: Conversation[] }>("/chat/conversations");
}

export async function getMessages(
  bookingId: string,
  options: { cursor?: string; limit?: number } = {},
): Promise<MessagePage> {
  const query = new URLSearchParams({ limit: String(options.limit ?? HISTORY_LIMIT) });
  if (options.cursor) query.set("cursor", options.cursor);
  return api.get<MessagePage>(`/chat/bookings/${encodeURIComponent(bookingId)}/messages?${query}`);
}

export async function sendMessage(bookingId: string, text: string): Promise<{ message: ChatMessage }> {
  return api.post<{ message: ChatMessage }>(`/chat/bookings/${encodeURIComponent(bookingId)}/messages`, {
    text: text.trim(),
  });
}

export async function markConversationRead(bookingId: string): Promise<void> {
  await api.post<unknown>(`/chat/bookings/${encodeURIComponent(bookingId)}/read`).catch(() => {});
}
