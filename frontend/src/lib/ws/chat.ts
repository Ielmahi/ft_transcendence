import type { ChatMessage } from "../api/chat";
import { openSocket } from "./socket";

/* New chat messages, live, for one booking (Boxee's /ws/chat/bookings/:id).
   After a message is saved, every open socket of the booking, the sender's
   included, receives { type: "chat.message", bookingId, message }: the
   screen ignores a copy it already has (same id). */

/* Calls onMessage for each new message of this booking, and onReconnect
   after the connection came back (reload the history to catch up).
   Returns the function that closes the connection. */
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
