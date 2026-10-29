import type { ChatMessage } from "../api/chat";
import { openSocket } from "./socket";

export function connectChat(
  bookingId: string,
  onMessage: (message: ChatMessage) => void,
  onReconnect?: () => void,
): () => void {
  return openSocket({
    path: `/ws/chat/bookings/${encodeURIComponent(bookingId)}`,
    protocol: "chat",
    onReconnect,
    onEvent: (event) => {
      if (event.type === "chat.message" && event.bookingId === bookingId) onMessage(event.message as ChatMessage);
    },
  });
}
