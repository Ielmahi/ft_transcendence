import { knownUser, type Locale, type Role, type User } from "./auth";
import { api } from "./client";
import { ApiError } from "./errors";

export const FULL_NAME_MAX = 70;

export const PHONE_PATTERN = /^(?:\+212|0)[5-7]\d{8}$/;

export function normalizePhone(value: string): string {
  return value.replace(/[\s.-]/g, "");
}

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const AVATAR_MAX_MB = 5;

export type ProfilePatch = {
  fullName?: string;
  phone?: string | null;
  locale?: Locale;
};

export type Friendship = "none" | "pending_sent" | "pending_received" | "friends";

export type PublicUser = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: Role;
  memberSince: string;
  isOnline: boolean;
  providerId?: string | null;
  friendship: Friendship;
  friendRequestId: string | null;
};

export async function updateMe(patch: ProfilePatch): Promise<{ user: User }> {
  try {
    const data = await api.patch<{ user: Partial<User> & { id: string } }>("/users/me", patch);
    const user = { ...knownUser(data.user.id), ...data.user } as User;
    return { user };
  } catch (error) {
    if (error instanceof ApiError && error.code === "VALIDATION_FAILED") {
      const byField: Record<string, string> = { phone: "PHONE_INVALID", fullName: "REQUIRED" };
      const details = error.details.map((detail) =>
        detail.code === "INVALID_FIELD" && byField[detail.field] ? { ...detail, code: byField[detail.field]! } : detail,
      );
      throw new ApiError(error.status, error.code, error.message, details);
    }
    throw error;
  }
}

export async function uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
  const body = new FormData();
  body.append("file", file);
  return api.post<{ avatarUrl: string }>("/users/me/avatar", body);
}

type ServerPublicUser = Omit<PublicUser, "friendship" | "friendRequestId"> & { friendship: string };

export async function getUser(id: string): Promise<PublicUser> {
  let data: ServerPublicUser;
  try {
    data = await api.get<ServerPublicUser>(`/users/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) throw new ApiError(404, "NOT_FOUND", "User not found");
    throw error;
  }
  let friendship: Friendship = data.friendship === "friends" ? "friends" : "none";
  let friendRequestId: string | null = null;
  if (data.friendship === "pending") {
    const requests = await api.get<{
      incoming: { id: string; from: { id: string } }[];
      outgoing: { id: string; to: { id: string } }[];
    }>("/friends/requests");
    const sent = requests.outgoing.find((request) => request.to.id === id);
    const received = requests.incoming.find((request) => request.from.id === id);
    if (sent) {
      friendship = "pending_sent";
      friendRequestId = sent.id;
    } else if (received) {
      friendship = "pending_received";
      friendRequestId = received.id;
    }
  }
  return { ...data, friendship, friendRequestId };
}
