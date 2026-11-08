# User presence

Backend routes can check a user's connected status with:

```ts
const online = app.isUserOnline(user.id);
// Or inside a handler: request.server.isUserOnline(user.id)
```

The helper is available on the app returned by `buildApp()` and inherited by its
plugins. Use it after the route's existing permission checks; it does not grant
access to a profile or create a public list of online users.

A user is online while at least one authenticated chat or notification socket
is open and its access token has not expired. Multiple tabs and connections
count together. Closing the last one makes the user offline. An HTTP login
without a WebSocket connection does not create presence.

The server sends a WebSocket ping every 30 seconds. Browsers reply automatically;
no JavaScript message is needed. A missing pong ends the connection on the next
check, so a lost network connection is normally detected within 60 seconds.
Expired tokens do not count as online, even if their close timer is delayed.

When a user's first qualifying connection opens or their last one closes, the
backend sends `{ type: "presence.updated" }` to authenticated notification
connections. This is an update hint without user IDs, not a notification row.
The friends page and open user profile refetch their existing endpoints, so
online status updates without a page reload. They also refetch after their
notification connection opens, recovering any changes missed while disconnected.
Background updates keep the current content visible while the request runs.

Logging out closes the current tab's connections. Other open tabs or devices
can keep the user online. Network failures still require heartbeat detection;
the resulting offline change is published when the dead connection is removed.

This is connection presence in memory on one backend instance. It is not a
database field or a last-seen timestamp. Multiple backend instances would need
a shared presence store and event distribution.
