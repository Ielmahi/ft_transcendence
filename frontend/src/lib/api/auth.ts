import i18n, { LOCALES, type Locale } from "../../i18n";
import { api, refreshAccessToken } from "./client";
import { setAccessToken } from "./token";
import { USE_FAKE_API } from "./config";
import { ApiError, type ErrorDetail } from "./errors";

/* The auth API, as the screens see it: Iman's real routes
   (backend/src/modules/auth/routes.ts), or the in-browser fake when
   VITE_USE_FAKE_API=true (see config.ts). Same names, same answers, same
   error codes either way, so the screens never know which one answered. */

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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ---------------- fake data, removed once the API exists ---------------- */

/* Two ready-made accounts, so every screen can be tried without signing up. */
export const DEMO_PASSWORD = "menage-demo-2026";
export const DEMO_ACCOUNTS: User[] = [
  {
    id: "u-customer",
    role: "customer",
    fullName: "Nadia Berrada",
    email: "client@m3allem.ma",
    phone: "0612345678",
    locale: "fr",
    avatarUrl: null,
  },
  {
    id: "u-provider",
    role: "provider",
    fullName: "Fatima Zahra",
    email: "cleaner@m3allem.ma",
    phone: null,
    locale: "fr",
    avatarUrl: null,
  },
];

/* A sample of the server's blocklist (common-passwords.txt). */
const COMMON_PASSWORDS = new Set([
  "1234567890",
  "123456789a",
  "password123",
  "azertyuiop",
  "qwertyuiop",
  "motdepasse",
  "iloveyou12",
  "0123456789",
]);

/* Accounts created on /register live in localStorage, like a database that
   survives the tab. The session key stands in for the refresh cookie. */
const USERS_KEY = "m3allem.fakeUsers";
const SESSION_KEY = "m3allem.fakeSession";
/* What Settings changed (name, phone, language, photo), for every account,
   demo ones included. */
const PROFILES_KEY = "m3allem.fakeProfiles";

type StoredUser = User & { passwordHash: string };

/* Even fake, a password is never kept as plain text. The real server uses
   argon2id; SHA-256 is enough for a fake that never leaves the browser. */
async function hash(password: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

function readUsers(): StoredUser[] {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    /* storage unavailable: the account just won't survive a refresh */
  }
}

function readSession(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function writeSession(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, userId);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
}

export type ProfileFields = Pick<User, "fullName" | "phone" | "locale" | "avatarUrl">;

function readProfiles(): Record<string, Partial<ProfileFields>> {
  try {
    return JSON.parse(localStorage.getItem(PROFILES_KEY) ?? "{}");
  } catch {
    return {};
  }
}

/* The account as the server would return it: stored fields, then what
   Settings changed. Accounts saved before phone/locale/photo existed get
   the server's defaults. */
function publicUser(user: User): User {
  const merged = { ...user, ...readProfiles()[user.id] };
  return {
    id: merged.id,
    role: merged.role,
    fullName: merged.fullName,
    email: merged.email,
    phone: merged.phone ?? null,
    locale: merged.locale ?? "fr",
    avatarUrl: merged.avatarUrl ?? null,
  };
}

async function findUser(email: string): Promise<StoredUser | undefined> {
  const wanted = email.trim().toLowerCase();
  const demo = DEMO_ACCOUNTS.find((u) => u.email === wanted);
  if (demo) return { ...demo, passwordHash: await hash(DEMO_PASSWORD) };
  return readUsers().find((u) => u.email === wanted);
}

function findById(id: string): User | undefined {
  const user = [...DEMO_ACCOUNTS, ...readUsers()].find((u) => u.id === id);
  return user && publicUser(user);
}

/* Fake only: an account by id, for the other fake modules (a cleaner's
   name and photo come from their account). */
export function fakeUserById(id: string): User | undefined {
  return findById(id);
}

/* Fake only: who an access token belongs to, as the server reads it from
   the Authorization header. Used by the other fake modules (users.ts). */
export function fakeUserFromToken(token: string | null): User | undefined {
  if (!token) return undefined;
  if (token.startsWith("fake.")) return findById(token.slice("fake.".length));
  /* A real access token (JWT): the modules not wired yet still run on fakes,
     so they get the logged-in user from here. "sub" is the user's id. */
  try {
    const payload = JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/")));
    return realUsers.get(payload.sub);
  } catch {
    return undefined;
  }
}

/* The real accounts seen this session (login, /me), for fakeUserFromToken. */
const realUsers = new Map<string, User>();

/* Fake only: saves what PATCH /users/me or the avatar upload changed. */
export function fakeSaveProfile(id: string, changes: Partial<ProfileFields>): User | undefined {
  const profiles = readProfiles();
  profiles[id] = { ...profiles[id], ...changes };
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    /* storage full or unavailable: the change won't survive a refresh */
  }
  return findById(id);
}

/* A real access token is a signed JWT that expires after ~15 minutes. */
function fakeToken(userId: string): string {
  return `fake.${userId}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------------- the fake endpoints ---------------- */

/* POST /api/v1/auth/register — body { role, fullName, email, password, locale }
   201 { user }  — no token: the account exists, the user logs in next.
   400 INVALID_REGISTRATION · 409 INVALID_REGISTRATION (EMAIL_ALREADY_IN_USE) */
async function fakeRegister(input: NewAccount): Promise<{ user: User }> {
  await wait(800);

  const details: ErrorDetail[] = [];
  if (!input.fullName.trim()) {
    details.push({ field: "fullName", code: "INVALID_FIELD", message: "Full name is required." });
  }
  if (!EMAIL_PATTERN.test(input.email.trim())) {
    details.push({ field: "email", code: "EMAIL_INVALID", message: "Invalid email address." });
  }
  if (input.password.length < PASSWORD_MIN) {
    details.push({
      field: "password",
      code: "PASSWORD_TOO_SHORT",
      message: "Password must contain at least 10 characters.",
    });
  } else if (input.password.length > PASSWORD_MAX) {
    details.push({
      field: "password",
      code: "PASSWORD_TOO_LONG",
      message: "Password must contain at most 128 characters.",
    });
  } else if (COMMON_PASSWORDS.has(input.password)) {
    details.push({
      field: "password",
      code: "PASSWORD_TOO_COMMON",
      message: "This password is too common. Choose another password.",
    });
  }
  if (details.length > 0) {
    throw new ApiError(400, "INVALID_REGISTRATION", "Registration details are invalid.", details);
  }

  if (await findUser(input.email)) {
    throw new ApiError(409, "INVALID_REGISTRATION", "Registration details are invalid.", [
      { field: "email", code: "EMAIL_ALREADY_IN_USE", message: "An account with this email already exists." },
    ]);
  }

  const user: User = {
    id: crypto.randomUUID(),
    role: input.role,
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: null,
    locale: input.locale,
    avatarUrl: null,
  };
  saveUsers([...readUsers(), { ...user, passwordHash: await hash(input.password) }]);
  return { user };
}

/* POST /api/v1/auth/login
   200 { accessToken, user } + Set-Cookie: refreshToken (HttpOnly)
   400 INVALID_LOGIN_INPUT · 401 INVALID_CREDENTIALS · 403 ACCOUNT_DISABLED
   Unknown email and wrong password give the same answer, so nobody can use
   this form to find out who has an account. */
async function fakeLogin(email: string, password: string): Promise<{ accessToken: string; user: User }> {
  await wait(700);

  if (!EMAIL_PATTERN.test(email.trim()) || !password) {
    throw new ApiError(400, "INVALID_LOGIN_INPUT", "Check your email and password fields.");
  }

  const user = await findUser(email);
  if (!user || user.passwordHash !== (await hash(password))) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  writeSession(user.id);
  return { accessToken: fakeToken(user.id), user: publicUser(user) };
}

/* POST /api/v1/auth/refresh — reads the refresh cookie, gives a new access
   token. Called when the app starts: that is how a session survives F5.
   200 { accessToken } · 401 NO_SESSION */
async function fakeRefresh(): Promise<{ accessToken: string }> {
  await wait(300);
  const userId = readSession();
  if (!userId || !findById(userId)) throw new ApiError(401, "NO_SESSION");
  return { accessToken: fakeToken(userId) };
}

/* GET /api/v1/auth/me — who the access token belongs to.
   200 { user } · 401 UNAUTHORIZED */
async function fakeMe(accessToken: string): Promise<{ user: User }> {
  await wait(200);
  const user = fakeUserFromToken(accessToken);
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  return { user };
}

/* POST /api/v1/auth/logout — revokes the refresh token, clears the cookie. 204 */
async function fakeLogout(): Promise<void> {
  await wait(200);
  writeSession(null);
}

/* ---------------- the real endpoints ---------------- */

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
  realUsers.set(result.id, result);
  return result;
}

/* POST /api/v1/auth/register — 201 { user }, no token: the account exists,
   AuthProvider logs in right after. The server doesn't take the language
   yet (strict body), so it isn't sent. */
export async function register(input: NewAccount): Promise<{ user: User }> {
  if (USE_FAKE_API) return fakeRegister(input);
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
  if (USE_FAKE_API) return fakeLogin(email, password);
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
  if (USE_FAKE_API) return fakeRefresh();
  const accessToken = await refreshAccessToken();
  if (!accessToken) throw new ApiError(401, "NO_SESSION");
  return { accessToken };
}

/* GET /api/v1/auth/me — who the current access token belongs to. */
export async function me(accessToken: string): Promise<{ user: User }> {
  if (USE_FAKE_API) return fakeMe(accessToken);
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
  if (USE_FAKE_API) return fakeLogout();
  await api.post<void>("/auth/logout", undefined, { auth: false });
}
