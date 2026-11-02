import { api } from "./client";

export type FriendPerson = { id: string; fullName: string; avatarUrl: string | null };

export type Friend = FriendPerson & { isOnline: boolean; since: string };

export type FriendRequests = {
  incoming: { id: string; from: FriendPerson; createdAt?: string }[];
  outgoing: { id: string; to: FriendPerson; createdAt?: string }[];
};

function byOnlineThenName(a: Friend, b: Friend): number {
  return Number(b.isOnline) - Number(a.isOnline) || a.fullName.localeCompare(b.fullName);
}

export async function getFriends(): Promise<{ data: Friend[] }> {
  const { data } = await api.get<{ data: Friend[] }>("/friends");
  return { data: [...data].sort(byOnlineThenName) };
}

export async function getFriendRequests(): Promise<FriendRequests> {
  return api.get<FriendRequests>("/friends/requests");
}

export async function sendFriendRequest(userId: string): Promise<{ id: string; status: "pending" | "accepted" }> {
  return api.post<{ id: string; status: "pending" | "accepted" }>("/friends/requests", { userId });
}

export async function acceptFriendRequest(id: string): Promise<{ id: string; status: "accepted" }> {
  return api.post<{ id: string; status: "accepted" }>(`/friends/requests/${encodeURIComponent(id)}/accept`);
}

export async function deleteFriendRequest(id: string): Promise<void> {
  await api.delete<void>(`/friends/requests/${encodeURIComponent(id)}`);
}

export async function removeFriend(userId: string): Promise<void> {
  await api.delete<void>(`/friends/${encodeURIComponent(userId)}`);
}
