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

This module currently lists existing notifications only. Marking them as read
and delivering them live are separate steps.
