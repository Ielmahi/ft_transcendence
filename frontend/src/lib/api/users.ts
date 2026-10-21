import { fakeSaveProfile, fakeUserById, fakeUserFromToken, type Locale, type Role, type User } from "./auth";
import { fakeDemoCustomer } from "./bookings";
import { api } from "./client";
import { USE_FAKE_API } from "./config";
import { ApiError, type ErrorDetail } from "./errors";
import { friendshipBetween } from "./friendStore";
import { getAccessToken } from "./token";

/* The users API (Iman): editing your own account from /settings, and the
   public profile of anyone. Real routes (backend/src/modules/users), or the
   in-browser fake when VITE_USE_FAKE_API=true (see config.ts). */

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
const AVATAR_MAX_BYTES = AVATAR_MAX_MB * 1024 * 1024;

/* What PATCH /users/me accepts. Every field is optional: only what changed is
   sent. phone: null removes the number. */
export type ProfilePatch = {
  fullName?: string;
  phone?: string | null;
  locale?: Locale;
};

const EDITABLE: (keyof ProfilePatch)[] = ["fullName", "phone", "locale"];
const LOCALES: Locale[] = ["fr", "ar", "en"];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* The server reads the user from the access token, never from the body. */
function currentUser(): User {
  const user = fakeUserFromToken(getAccessToken());
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  return user;
}

/* ---------------- the endpoints ---------------- */

/* PATCH /api/v1/users/me — body { fullName?, phone?, locale? }
   200 { user } · 400 VALIDATION_FAILED (one detail per field) · 401
   Any other field (email, role, password…) is refused: otherwise a client
   could turn itself into a cleaner by adding "role" to the body. */
async function fakeUpdateMe(patch: ProfilePatch): Promise<{ user: User }> {
  await wait(600);
  const user = currentUser();

  const details: ErrorDetail[] = [];
  for (const field of Object.keys(patch)) {
    if (!EDITABLE.includes(field as keyof ProfilePatch)) {
      details.push({ field, code: "UNKNOWN_FIELD", message: "This field can't be changed here." });
    }
  }
  if (patch.fullName !== undefined) {
    const name = patch.fullName.trim();
    if (!name) {
      details.push({ field: "fullName", code: "REQUIRED", message: "Full name is required." });
    } else if (name.length > FULL_NAME_MAX) {
      details.push({
        field: "fullName",
        code: "TOO_LONG",
        message: `At most ${FULL_NAME_MAX} characters.`,
        params: { max: FULL_NAME_MAX },
      });
    }
  }
  if (patch.phone !== undefined && patch.phone !== null && !PHONE_PATTERN.test(patch.phone)) {
    details.push({ field: "phone", code: "PHONE_INVALID", message: "Invalid phone number." });
  }
  if (patch.locale !== undefined && !LOCALES.includes(patch.locale)) {
    details.push({ field: "locale", code: "INVALID_FIELD", message: "Unknown language." });
  }
  if (details.length > 0) {
    throw new ApiError(400, "VALIDATION_FAILED", "Some fields are invalid.", details);
  }

  const saved = fakeSaveProfile(user.id, {
    ...(patch.fullName !== undefined && { fullName: patch.fullName.trim() }),
    ...(patch.phone !== undefined && { phone: patch.phone }),
    ...(patch.locale !== undefined && { locale: patch.locale }),
  });
  if (!saved) throw new ApiError(401, "UNAUTHORIZED");
  return { user: saved };
}

/* POST /api/v1/users/me/avatar — multipart/form-data, field "file"
   200 { avatarUrl } · 413 FILE_TOO_LARGE · 415 BAD_TYPE
   The real call: const body = new FormData(); body.append("file", file).
   The server checks the real type of the file, not the name or what the
   browser claims. */
async function fakeUploadAvatar(file: File): Promise<{ avatarUrl: string }> {
  await wait(900);
  const user = currentUser();

  if (!AVATAR_TYPES.includes(file.type)) {
    throw new ApiError(415, "BAD_TYPE", "Use a JPG, PNG or WebP image.");
  }
  if (file.size > AVATAR_MAX_BYTES) {
    throw new ApiError(413, "FILE_TOO_LARGE", `The file is larger than ${AVATAR_MAX_MB} MB.`);
  }

  const avatarUrl = await shrink(file);
  fakeSaveProfile(user.id, { avatarUrl });
  return { avatarUrl };
}

/* Fake only: the server would store the file and return "/uploads/…". Here a
   256×256 copy (center-cropped) is kept as a data URL: small enough for
   localStorage, which a 5 MB photo would fill. A file that isn't really an
   image fails to decode, like on the server. */
async function shrink(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ApiError(415, "BAD_TYPE", "Use a JPG, PNG or WebP image.");
  }
  const SIZE = 256;
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas
    .getContext("2d")
    ?.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

/* ---------------- public profiles ---------------- */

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

/* Fake only: anyone the fakes know, accounts or demo clients. */
export function fakePerson(id: string): { id: string; fullName: string; avatarUrl: string | null; role: Role } | null {
  const user = fakeUserById(id);
  if (user) return { id, fullName: user.fullName, avatarUrl: user.avatarUrl, role: user.role };
  const demo = fakeDemoCustomer(id);
  return demo ? { ...demo, role: "customer" } : null;
}

/* Fake only: Boxee's presence (open WebSockets) decides who is online. Here,
   the viewer and a few demo people. */
const DEMO_ONLINE = new Set(["u-provider", "c-sara"]);

export function fakeIsOnline(id: string): boolean {
  return DEMO_ONLINE.has(id) || fakeUserFromToken(getAccessToken())?.id === id;
}

const DEMO_MEMBER_SINCE: Record<string, string> = {
  "u-customer": "2025-03-14T10:00:00.000Z",
  "u-provider": "2024-11-02T10:00:00.000Z",
};

/* GET /api/v1/users/:id
   200 { id, fullName, avatarUrl, role, memberSince, isOnline, friendship, friendRequestId }
   400 INVALID_USER_ID · 404 NOT_FOUND */
async function fakeGetUser(id: string): Promise<PublicUser> {
  await wait(400);
  const person = fakePerson(id);
  if (!person) throw new ApiError(404, "NOT_FOUND", "The user was not found.");

  const viewerId = fakeUserFromToken(getAccessToken())?.id ?? null;
  let friendship: Friendship = "none";
  let friendRequestId: string | null = null;
  const row = viewerId && viewerId !== id ? friendshipBetween(viewerId, id) : undefined;
  if (row?.status === "accepted") friendship = "friends";
  else if (row) {
    friendship = row.requesterId === viewerId ? "pending_sent" : "pending_received";
    friendRequestId = row.id;
  }

  return {
    ...person,
    memberSince: DEMO_MEMBER_SINCE[id] ?? "2025-06-01T10:00:00.000Z",
    isOnline: fakeIsOnline(id),
    friendship,
    friendRequestId,
  };
}

/* ---------------- the real endpoints ---------------- */

/* PATCH /api/v1/users/me — 200 { user: { id, fullName, phone, locale } }.
   The server answers only the edited fields: they are laid over the account
   we already know, so callers still get a whole User. Its validation errors
   all say INVALID_FIELD; the field tells us which message to show. */
export async function updateMe(patch: ProfilePatch): Promise<{ user: User }> {
  if (USE_FAKE_API) return fakeUpdateMe(patch);
  try {
    const data = await api.patch<{ user: Partial<User> & { id: string } }>("/users/me", patch);
    const known = fakeUserFromToken(getAccessToken());
    const user = { ...known, ...data.user } as User;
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
  if (USE_FAKE_API) return fakeUploadAvatar(file);
  const body = new FormData();
  body.append("file", file);
  return api.post<{ avatarUrl: string }>("/users/me/avatar", body);
}

/* GET /api/v1/users/:id — 200 { id, fullName, role, memberSince, avatarUrl,
   friendship, isOnline }. The server says "pending" without saying who
   asked (asked to Iman): the viewer's own requests tell us, and give the
   request's id for the cancel / accept / decline buttons. */
export async function getUser(id: string): Promise<PublicUser> {
  if (USE_FAKE_API) return fakeGetUser(id);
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
