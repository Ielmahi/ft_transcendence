import i18n, { LOCALES, type Locale } from "../../i18n";
import { api, refreshAccessToken } from "./client";
import { setAccessToken } from "./token";
import { ApiError } from "./errors";

/* The auth API, as the screens see it: Iman's routes
   (backend/src/modules/auth/routes.ts), mapped to the shapes below. */

export type Role = "customer" | "provider";
export type { Locale };

export type User = {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  phone: string | null;
  /* Saved on the account, so the language follows the user to any device. */
  locale: Locale;
  /* null: no photo yet, the Avatar shows the initials. */
  avatarUrl: string | null;
};

export type NewAccount = {
  role: Role;
  fullName: string;
  email: string;
  password: string;
  locale: Locale;
};

/* The password policy agreed with Iman: length only, no "1 capital, 1 symbol"
   rules, and a list of passwords too common to accept. */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

/* The account as the server sends it. /auth/login and /auth/me don't send
   phone, locale or photo yet (asked to Iman): until they do, phone and photo
   are empty and the language stays the one on screen, so logging in never
   switches it. */
type ServerUser = {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  phone?: string | null;
  locale?: string | null;
  avatarUrl?: string | null;
};

function toUser(user: ServerUser): User {
  const locale = (LOCALES as readonly string[]).includes(user.locale ?? "")
    ? (user.locale as Locale)
    : (i18n.language as Locale);
  const result: User = {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    locale,
    avatarUrl: user.avatarUrl ?? null,
  };
  knownUsers.set(result.id, result);
  return result;
}

/* The accounts this tab has seen (login, /me), so a partial answer (PATCH
   /users/me sends only the edited fields) can be laid over the whole user. */
const knownUsers = new Map<string, User>();

export function knownUser(id: string): User | undefined {
  return knownUsers.get(id);
}

/* POST /api/v1/auth/register — 201 { user }, no token: the account exists,
   AuthProvider logs in right after. The server doesn't take the language
   yet (strict body), so it isn't sent. */
export async function register(input: NewAccount): Promise<{ user: User }> {
  const { role, fullName, email, password } = input;
  const data = await api.post<{ user: ServerUser }>(
    "/auth/register",
    { role, fullName: fullName.trim(), email: email.trim().toLowerCase(), password },
    { auth: false },
  );
  return { user: toUser(data.user) };
}

/* POST /api/v1/auth/login — 200 { accessToken, user } + the refresh cookie. */
export async function login(email: string, password: string): Promise<{ accessToken: string; user: User }> {
  const data = await api.post<{ accessToken: string; user: ServerUser }>(
    "/auth/login",
    { email: email.trim().toLowerCase(), password },
    { auth: false },
  );
  /* Login answers id, name, email and role only; /me also has the phone,
     the photo and the saved language, so the session starts with all of
     it (the language applies right away). */
  setAccessToken(data.accessToken);
  const full = await api.get<{ user: ServerUser }>("/auth/me").catch(() => ({ user: data.user }));
  return { accessToken: data.accessToken, user: toUser(full.user) };
}

/* POST /api/v1/auth/refresh — the cookie gives a new access token. Shares
   the client's single in-flight refresh (see client.ts). */
export async function refresh(): Promise<{ accessToken: string }> {
  const accessToken = await refreshAccessToken();
  if (!accessToken) throw new ApiError(401, "NO_SESSION");
  return { accessToken };
}

/* GET /api/v1/auth/me — who the current access token belongs to. */
export async function me(): Promise<{ user: User }> {
  const data = await api.get<{ user: ServerUser }>("/auth/me");
  /* /me doesn't send the photo yet (asked to Iman); the public profile does,
     so the header and Settings keep it after a reload. Removed once /me
     sends avatarUrl. */
  if (data.user.avatarUrl === undefined) {
    const profile = await api
      .get<{ avatarUrl: string | null }>(`/users/${data.user.id}`)
      .catch(() => ({ avatarUrl: null }));
    data.user.avatarUrl = profile.avatarUrl;
  }
  return { user: toUser(data.user) };
}

/* POST /api/v1/auth/logout — revokes the refresh token, clears the cookie. 204 */
export async function logout(): Promise<void> {
  await api.post<void>("/auth/logout", undefined, { auth: false });
}
