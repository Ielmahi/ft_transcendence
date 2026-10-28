import { knownUser, type Locale, type Role, type User } from "./auth";
import { api } from "./client";
import { ApiError } from "./errors";

/* The users API (Iman): editing your own account from /settings, and the
   public profile of anyone (backend/src/modules/users). */

export const FULL_NAME_MAX = 100;

/* Moroccan numbers: 05, 06 or 07 then 8 digits, or +212 in place of the 0.
   People type spaces, dots or dashes ("06 12 34 56 78"); they are removed
   before sending, so the server stores one format. */
export const PHONE_PATTERN = /^(?:\+212|0)[5-7]\d{8}$/;

export function normalizePhone(value: string): string {
  return value.replace(/[\s.-]/g, "");
}

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const AVATAR_MAX_MB = 5;

/* What PATCH /users/me accepts. Every field is optional: only what changed is
   sent. phone: null removes the number. */
export type ProfilePatch = {
  fullName?: string;
  phone?: string | null;
  locale?: Locale;
};

/* How the viewer is linked to this person: which friend button to show.
   pending_sent: I asked, waiting. pending_received: they asked me. */
export type Friendship = "none" | "pending_sent" | "pending_received" | "friends";

/* GET /users/:id — the public profile. Never the email or the phone. */
export type PublicUser = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: Role;
  memberSince: string;
  isOnline: boolean;
  friendship: Friendship;
  /* The pending request between us, so it can be cancelled or declined
     right from the profile. null when there is none. */
  friendRequestId: string | null;
};

/* PATCH /api/v1/users/me — 200 { user: { id, fullName, phone, locale } }.
   The server answers only the edited fields: they are laid over the account
   we already know, so callers still get a whole User. Its validation errors
   all say INVALID_FIELD; the field tells us which message to show. */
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

/* POST /api/v1/users/me/avatar — multipart, field "file". 200 { avatarUrl }
   · 413 FILE_TOO_LARGE · 415 BAD_TYPE. The server checks the real type of
   the bytes, not the name. */
export async function uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
  const body = new FormData();
  body.append("file", file);
  return api.post<{ avatarUrl: string }>("/users/me/avatar", body);
}

/* GET /api/v1/users/:id — 200 { id, fullName, role, memberSince, avatarUrl,
   friendship, isOnline }. The server says "pending" without saying who
   asked (asked to Iman): the viewer's own requests tell us, and give the
   request's id for the cancel / accept / decline buttons. */
export async function getUser(id: string): Promise<PublicUser> {
  const data = await api.get<Omit<PublicUser, "friendship" | "friendRequestId"> & { friendship: string }>(
    `/users/${id}`,
  );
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
