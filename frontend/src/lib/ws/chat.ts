import type { ChatMessage } from "../api/chat";
import { USE_FAKE_API } from "../api/config";
import { openSocket } from "./socket";

/* New chat messages, live, for one booking (Boxee's /ws/chat/bookings/:id).
   After a message is saved, every open socket of the booking, the sender's
   included, receives { type: "chat.message", bookingId, message }: the
   screen ignores a copy it already has (same id).

   With VITE_USE_FAKE_API=true, a BroadcastChannel carries the same event
   between the tabs of this browser. */

const CHANNEL = "m3allem.fakeChat";

type ChatEvent = { type: "chat.message"; bookingId: string; message: ChatMessage };

/* Calls onMessage for each new message of this booking, and onReconnect
   after the connection came back (reload the history to catch up).
   Returns the function that closes the connection. */
export function connectChat(
  bookingId: string,
  onMessage: (message: ChatMessage) => void,
  onReconnect?: () => void,
): () => void {
  if (USE_FAKE_API) return connectFake(bookingId, onMessage);
  return openSocket({
    path: `/ws/chat/bookings/${encodeURIComponent(bookingId)}`,
    protocol: "chat",
    onReconnect,
    onEvent: (event) => {
      if (event.type === "chat.message" && event.bookingId === bookingId) onMessage(event.message as ChatMessage);
    },
  });
}

function connectFake(bookingId: string, onMessage: (message: ChatMessage) => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<ChatEvent>) => {
    if (event.data?.type === "chat.message" && event.data.bookingId === bookingId) onMessage(event.data.message);
  };
  return () => channel.close();
}

/* Fake only: what the server does after saving a message. */
export function fakeBroadcast(message: ChatMessage): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage({ type: "chat.message", bookingId: message.bookingId, message } satisfies ChatEvent);
  channel.close();
}
