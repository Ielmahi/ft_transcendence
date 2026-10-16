import { fakeSaveProfile, fakeUserFromToken, type Locale, type User } from "./auth";
import { ApiError, type ErrorDetail } from "./errors";
import { getAccessToken } from "./token";

/* The users API (Iman): editing your own account from /settings. Fake for
   now, shaped after the blueprint. Only these bodies change when the backend
   is wired. */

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
export async function updateMe(patch: ProfilePatch): Promise<{ user: User }> {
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
export async function uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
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
