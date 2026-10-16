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
