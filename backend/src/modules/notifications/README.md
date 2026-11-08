# Listing notifications

Use the access token returned by login:

```http
GET /api/v1/notifications?limit=20
Authorization: Bearer <accessToken>
```

The server verifies the token and checks that the account exists and is active.
The user ID comes from authentication, never from query parameters or `x-user-id`.

The response is `{ notifications, nextCursor, unreadTotal }`, newest first. `unreadTotal`
counts all unread notifications for the authenticated user, not just this page.
Pass `unread=true` to list only unread notifications (`false` lists all).
Each notification
includes its `id`, `userId`, `type`, `payload`, `readAt`, and `createdAt`.
Dates are ISO strings; `readAt: null` means unread. Listing does not mark items read.
Notifications with `payload.actorId` (or legacy `customerId`) include
`payload.actorName`, resolved in one batch. A deleted actor has a null name.
Names already saved in the payload are preserved.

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

## Mark all notifications as read

`POST /api/v1/notifications/read-all` with a Bearer access token returns `204`.
Only this user's unread records are changed; existing read timestamps remain intact.
No body is needed. Read operations do not create additional notifications.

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

Reviews create `review_received` for the provider, with `bookingId`, `reviewId`,
`rating`, `actorId`, and `actorName`. Review submission requires a Bearer token;
the old development `x-user-id` fallback is no longer accepted on that route.
Removing an accepted friendship creates `friend_removed` for the other user.
These notifications are saved inside the same transaction as the originating
action and published only after commit.

When a sender cancels a pending friend request, its `friend_request`
notification is deleted in the transaction. After commit, the recipient receives:

```ts
{ type: "notification.deleted", notificationId }
```

Remove that row and refresh the unread total. Declining an incoming friend
request is silent: it does not create or delete notifications or emit an event.

This socket also emits `{ type: "chat.updated", bookingId }` to the booking's
two participants after a message is sent or incoming messages are marked read.
Refetch `/api/v1/chat/conversations` when this event arrives. It is an update
hint, not a notification record; do not increment the notification bell for it.

When connection presence changes, authenticated notification sockets receive
`{ type: "presence.updated" }`. Refetch visible profile/friend data to get the
current online status through the existing endpoints. This event contains no
user IDs, creates no notification record, and does not change the bell count.
Refresh presence data after connecting or reconnecting as well, because events
sent while disconnected are not replayed.

The socket closes with code `1008` when its token expires. Refresh the token,
reconnect, and fetch the notification list to recover missed items. Delivery
also checks that the recipient account is still active; deleted or disabled
accounts receive no event and their connections close. A failed account lookup
closes the affected sockets with `1011`.

Delivery is best effort: an offline or broken connection never rolls back a saved
booking or notification. Connections belong to one backend instance; multiple
instances would need shared event distribution. Marking read continues to use
the PATCH endpoint and does not emit a live event.
