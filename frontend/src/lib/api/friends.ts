import { api } from "./client";

/* The friends API (Iman): backend/src/modules/friends. */

export type FriendPerson = { id: string; fullName: string; avatarUrl: string | null };

export type Friend = FriendPerson & { isOnline: boolean; since: string };

/* createdAt: when the request was sent. The server doesn't send it yet
   (asked to Iman), so the page shows the date only when it is there. */
export type FriendRequests = {
  incoming: { id: string; from: FriendPerson; createdAt?: string }[];
  outgoing: { id: string; to: FriendPerson; createdAt?: string }[];
};

/* Online first, then by name: the server sorts by date of friendship. */
function byOnlineThenName(a: Friend, b: Friend): number {
  return Number(b.isOnline) - Number(a.isOnline) || a.fullName.localeCompare(b.fullName);
}

/* GET /api/v1/friends — 200 { data: [{ id, fullName, avatarUrl, isOnline, since }] } */
export async function getFriends(): Promise<{ data: Friend[] }> {
  const { data } = await api.get<{ data: Friend[] }>("/friends");
  return { data: [...data].sort(byOnlineThenName) };
}

/* GET /api/v1/friends/requests — 200 { incoming, outgoing }, newest first. */
export async function getFriendRequests(): Promise<FriendRequests> {
  return api.get<FriendRequests>("/friends/requests");
}

/* POST /api/v1/friends/requests — body { userId }. 201 { id, status: "pending" },
   or 200 { id, status: "accepted" } when they had already asked me. */
export async function sendFriendRequest(userId: string): Promise<{ id: string; status: "pending" | "accepted" }> {
  return api.post<{ id: string; status: "pending" | "accepted" }>("/friends/requests", { userId });
}

/* POST /api/v1/friends/requests/:id/accept — 200 { id, status: "accepted" } */
export async function acceptFriendRequest(id: string): Promise<{ id: string; status: "accepted" }> {
  return api.post<{ id: string; status: "accepted" }>(`/friends/requests/${encodeURIComponent(id)}/accept`);
}

/* DELETE /api/v1/friends/requests/:id — 204. Decline (receiver) or cancel (sender). */
export async function deleteFriendRequest(id: string): Promise<void> {
  await api.delete<void>(`/friends/requests/${encodeURIComponent(id)}`);
}

/* DELETE /api/v1/friends/:userId — 204 · 404 NOT_FRIENDS */
export async function removeFriend(userId: string): Promise<void> {
  await api.delete<void>(`/friends/${encodeURIComponent(userId)}`);
}
