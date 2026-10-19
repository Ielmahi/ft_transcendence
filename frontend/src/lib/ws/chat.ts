import type { ChatMessage } from "../api/chat";

/* New chat messages, live, for one booking. Boxee's server pushes
   { type: "chat.message", bookingId, message } to every open socket of the
   booking, the sender's included.

   The real connection, once the backend is wired (from his README):

     const url = new URL(`/ws/chat/bookings/${bookingId}`, location.href);
     url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
     const socket = new WebSocket(url, ["chat", `auth.${getAccessToken()}`]);

   The token goes in the protocol list, never in the URL: URLs end up in
   server logs and browser history. When the access token expires the
   server closes the socket (code 1008): refresh it, reconnect, and reload
   the history to catch what was missed.

   Fake for now: a BroadcastChannel carries the same event between the tabs
   of this browser, so a message sent in one tab appears in the others. */

const CHANNEL = "m3allem.fakeChat";

type ChatEvent = { type: "chat.message"; bookingId: string; message: ChatMessage };

/* Calls onMessage for each new message of this booking. Returns the
   function that closes the connection (call it when the page closes). */
export function connectChat(bookingId: string, onMessage: (message: ChatMessage) => void): () => void {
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
