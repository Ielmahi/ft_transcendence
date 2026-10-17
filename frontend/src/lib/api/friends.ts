import { fakeUserFromToken } from "./auth";
import { ApiError } from "./errors";
import { deleteFriendship, friendshipBetween, readFriendships, saveFriendship } from "./friendStore";
import { fakeNotify } from "./notificationStore";
import { getAccessToken } from "./token";
import { fakeIsOnline, fakePerson } from "./users";

/* The friends API (Iman). Fake for now, shaped after the blueprint: her
   routes don't exist yet. Only these bodies change when the backend is
   wired. */

export type FriendPerson = { id: string; fullName: string; avatarUrl: string | null };

export type Friend = FriendPerson & { isOnline: boolean; since: string };

export type FriendRequests = {
  incoming: { id: string; from: FriendPerson; createdAt: string }[];
  outgoing: { id: string; to: FriendPerson; createdAt: string }[];
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function me(): string {
  const user = fakeUserFromToken(getAccessToken());
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  return user.id;
}

function personOf(id: string): FriendPerson {
  const person = fakePerson(id);
  return { id, fullName: person?.fullName ?? "—", avatarUrl: person?.avatarUrl ?? null };
}

/* GET /api/v1/friends — my friends, online first, then by name.
   200 { data: [{ id, fullName, avatarUrl, isOnline, since }] }
   isOnline comes from the open WebSockets (Boxee's presence), not the database. */
export async function getFriends(): Promise<{ data: Friend[] }> {
  await wait(400);
  const myId = me();
  const data = readFriendships()
    .filter((r) => r.status === "accepted" && (r.requesterId === myId || r.addresseeId === myId))
    .map((r) => {
      const otherId = r.requesterId === myId ? r.addresseeId : r.requesterId;
      return { ...personOf(otherId), isOnline: fakeIsOnline(otherId), since: r.acceptedAt ?? r.createdAt };
    })
    .sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || a.fullName.localeCompare(b.fullName));
  return { data };
}

/* GET /api/v1/friends/requests — 200 { incoming, outgoing }, newest first. */
export async function getFriendRequests(): Promise<FriendRequests> {
  await wait(350);
  const myId = me();
  const pending = readFriendships()
    .filter((r) => r.status === "pending")
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return {
    incoming: pending
      .filter((r) => r.addresseeId === myId)
      .map((r) => ({ id: r.id, from: personOf(r.requesterId), createdAt: r.createdAt })),
    outgoing: pending
      .filter((r) => r.requesterId === myId)
      .map((r) => ({ id: r.id, to: personOf(r.addresseeId), createdAt: r.createdAt })),
  };
}

/* POST /api/v1/friends/requests — body { userId }
   201 { id, status: "pending" } · 200 { id, status: "accepted" }
   400 CANNOT_FRIEND_SELF · 404 USER_NOT_FOUND · 409 ALREADY_FRIENDS · 409 REQUEST_ALREADY_SENT
   If the other person already asked me, this accepts their request instead
   of creating a second one: one row per pair, never two (A→B and B→A). */
export async function sendFriendRequest(userId: string): Promise<{ id: string; status: "pending" | "accepted" }> {
  await wait(500);
  const myId = me();
  if (userId === myId) throw new ApiError(400, "CANNOT_FRIEND_SELF");
  if (!fakePerson(userId)) throw new ApiError(404, "USER_NOT_FOUND");

  const row = friendshipBetween(myId, userId);
  if (row?.status === "accepted") throw new ApiError(409, "ALREADY_FRIENDS");
  if (row && row.requesterId === myId) throw new ApiError(409, "REQUEST_ALREADY_SENT");
  if (row) {
    const accepted = { ...row, status: "accepted" as const, acceptedAt: new Date().toISOString() };
    saveFriendship(accepted);
    fakeNotify(row.requesterId, "friend_accepted", { userId: myId, actorName: personOf(myId).fullName });
    return { id: row.id, status: "accepted" };
  }

  const created = {
    id: crypto.randomUUID(),
    requesterId: myId,
    addresseeId: userId,
    status: "pending" as const,
    createdAt: new Date().toISOString(),
    acceptedAt: null,
  };
  saveFriendship(created);
  fakeNotify(userId, "friend_request", { requestId: created.id, userId: myId, actorName: personOf(myId).fullName });
  return { id: created.id, status: "pending" };
}

/* POST /api/v1/friends/requests/:id/accept — 200 { id, status: "accepted" }
   404 REQUEST_NOT_FOUND: only the person who received it can accept. */
export async function acceptFriendRequest(id: string): Promise<{ id: string; status: "accepted" }> {
  await wait(450);
  const myId = me();
  const row = readFriendships().find((r) => r.id === id && r.status === "pending" && r.addresseeId === myId);
  if (!row) throw new ApiError(404, "REQUEST_NOT_FOUND");
  saveFriendship({ ...row, status: "accepted", acceptedAt: new Date().toISOString() });
  fakeNotify(row.requesterId, "friend_accepted", { userId: myId, actorName: personOf(myId).fullName });
  return { id, status: "accepted" };
}

/* DELETE /api/v1/friends/requests/:id — 204 · 404 REQUEST_NOT_FOUND
   The receiver declines, the sender cancels: same call. */
export async function deleteFriendRequest(id: string): Promise<void> {
  await wait(400);
  const myId = me();
  const row = readFriendships().find(
    (r) => r.id === id && r.status === "pending" && (r.addresseeId === myId || r.requesterId === myId),
  );
  if (!row) throw new ApiError(404, "REQUEST_NOT_FOUND");
  deleteFriendship(id);
}

/* DELETE /api/v1/friends/:userId — 204 · 404 NOT_FRIENDS */
export async function removeFriend(userId: string): Promise<void> {
  await wait(400);
  const row = friendshipBetween(me(), userId);
  if (row?.status !== "accepted") throw new ApiError(404, "NOT_FRIENDS");
  deleteFriendship(row.id);
}
