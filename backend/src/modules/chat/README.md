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
Token validity is checked when the connection opens; reconnect with a current
token. Refresh tokens and client-supplied user IDs are not accepted as identity.

Message sending still uses the POST endpoint. Live message broadcasting is a
separate task; a successful connection currently emits `chat.connected`.
