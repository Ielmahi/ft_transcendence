# Listing notifications

Use the access token returned by login:

```http
GET /api/v1/notifications?limit=20
Authorization: Bearer <accessToken>
```

The server verifies the token and checks that the account exists and is active.
The user ID comes from authentication, never from query parameters or `x-user-id`.

The response is `{ notifications, nextCursor }`, newest first. Each notification
includes its `id`, `userId`, `type`, `payload`, `readAt`, and `createdAt`.
Dates are ISO strings; `readAt: null` means unread. Listing does not mark items read.

`limit` defaults to 50 and must be between 1 and 100. To load the next page,
pass the returned `nextCursor` as `cursor` and keep the same limit. A null cursor
means there are no more results. A cursor must belong to the authenticated user.

Errors use `{ error: { code, message } }`:

- `401`: missing or invalid access token, or deleted account.
- `403`: disabled account.
- `400`: invalid query parameters, missing cursor record, or another user's cursor.
- `500`: internal failure, with details kept out of the response.

## Mark a notification as read

```http
PATCH /api/v1/notifications/<notificationId>/read
Authorization: Bearer <accessToken>
```

No request body is needed. The server sets `readAt` and returns `200` with
`{ notification }`. Only the authenticated owner can mark the notification read.
Calling again returns the existing read timestamp, including when requests
arrive simultaneously. Listing notifications continues to leave read status unchanged.

A malformed notification ID returns `400` with `INVALID_NOTIFICATION_ID`.
Missing notifications and another user's notifications both return `404` with
`NOTIFICATION_NOT_FOUND`. Authentication and internal errors follow the format above.

## Live notifications

Open one authenticated connection per browser tab:

```ts
const url = new URL("/ws/notifications", location.href);
url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
const socket = new WebSocket(url, ["notifications", `auth.${accessToken}`]);
```

The server negotiates only `notifications`, never the token. Non-browser clients
can instead supply `Authorization: Bearer <accessToken>`. Credentials in URLs
and client-supplied user IDs are not accepted as identity.

The first event is `{ type: "notifications.connected", userId }`. When a booking
is created or its status changes, the database transaction saves the booking
and notification together. After commit, the recipient's open tabs receive
`{ type: "notification.created", notification }`, containing the saved record.
Use the notification ID to avoid duplicates when combining live events and lists.
Clients cannot create notifications by sending WebSocket messages.

The socket closes with code `1008` when its token expires. Refresh the token,
reconnect, and fetch the notification list to recover missed items. Delivery
also checks that the recipient account is still active; deleted or disabled
accounts receive no event and their connections close. A failed account lookup
closes the affected sockets with `1011`.

Delivery is best effort: an offline or broken connection never rolls back a saved
booking or notification. Connections belong to one backend instance; multiple
instances would need shared event distribution. Marking read continues to use
the PATCH endpoint and does not emit a live event.
