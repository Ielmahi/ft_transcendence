# Chat authentication

Use the access token returned by `POST /api/v1/auth/login`.
The backend verifies it with the existing auth helper, checks that the account
still exists and is active, then checks access to the requested booking.

For history and sending messages, pass `Authorization: Bearer <accessToken>`:

```ts
fetch(`/api/v1/chat/bookings/${bookingId}/messages`, {
  headers: { Authorization: `Bearer ${accessToken}` }
});
```

Browsers cannot set an Authorization header when opening a WebSocket. Supply
the token through the handshake's protocol list instead:

```ts
const url = new URL(`/ws/chat/bookings/${bookingId}`, location.href);
url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
const socket = new WebSocket(url, ["chat", `auth.${accessToken}`]);
```

The server selects only `chat` as the response protocol. Do not put access
tokens in URLs or log the Authorization / Sec-WebSocket-Protocol headers.
Non-browser clients may use the Authorization header for WebSockets too.
Token validity is checked when the connection opens. When its access token
expires, the socket is removed from the booking group and closed with code
`1008` and reason `Access token expired`. Refresh your token and open a new
connection, then load history to recover missed messages. An existing socket
does not adopt a refreshed token automatically. Refresh tokens and
client-supplied user IDs are not accepted as identity.

Before every broadcast, the server checks that each connected recipient's
account still exists and is active. An inactive or deleted account receives
no message, and all its connections on this backend are closed with code
`1008` and reason `Account is no longer active`. This check runs when a message
is broadcast; idle connections still close at token expiry. If account lookup
fails, delivery is skipped and the affected connections close with code `1011`.
The message remains saved and POST still returns success; reconnect and use
history once the service is available again.

Message sending uses the POST endpoint. A successful connection first emits
`chat.connected`. After a message is saved, every open socket for that booking
(including the sender's sockets) receives:

```ts
{ type: "chat.message", bookingId, message }
```

`message` is the same saved record returned by POST, including its ID, sender,
body, creation timestamp and read status. Dates are serialized as ISO strings.
Use the message ID to avoid displaying duplicates from POST and WebSocket.

Delivery is best effort: a disconnected client can recover messages using the
history endpoint. Socket failures do not undo a saved message. Booking groups
are in memory on one backend instance; multiple instances would need shared
message distribution.

## Sending rules

`POST /api/v1/chat/bookings/:bookingId/messages` accepts only `{ text }`.
After trimming, text must contain 1–2000 characters (`400 INVALID_MESSAGE`).
Only the booking customer and provider can send (`403 CHAT_ACCESS_DENIED`);
the booking must currently be `accepted` (`409 CHAT_CLOSED` otherwise).
History remains readable to participants after completion/cancellation.

## Conversation list

`GET /api/v1/chat/conversations` requires the same Bearer token and returns:

```ts
{ conversations: [{
  bookingId, status,
  otherUser: { id, fullName, avatarUrl },
  unreadCount, lastMessage
}] }
```

The list includes the user's accepted bookings and any of their bookings with
existing messages, newest activity first. `lastMessage` is the complete newest
message or null. `unreadCount` counts only incoming messages with `readAt: null`.
Fetching conversations or history does not mark anything read.

## Mark incoming messages as read

`POST /api/v1/chat/bookings/:bookingId/read` needs no body and returns
`{ updatedCount, readAt }`. Only incoming unread messages created at or before
the request cutoff are changed. Own messages and previously read timestamps
are left untouched. An outsider receives `403 CHAT_ACCESS_DENIED`.

When rows change, authenticated booking sockets receive:

```ts
{ type: "chat.read", bookingId, userId, readAt }
```

`userId` is the reader. Update messages sent by the other participant with
`createdAt <= readAt`; do not mark the reader's own messages as read.
Every participant's `/ws/notifications` connections also receive
`{ type: "chat.updated", bookingId }` after sending or marking read. Refetch
the conversation list to refresh previews/counts even when no chat is open.
No notification row is created by these chat events. Reconnect and refetch
history/list after a disconnection, since live delivery is best effort.
