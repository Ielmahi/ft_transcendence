import { ApiError, type ErrorDetail } from "./errors";

/* The auth API, as the screens see it. Fake for now, shaped after Iman's real
   routes (backend/src/modules/auth/routes.ts): same codes, same answers.
   Only these bodies change when the backend is wired. */

export type Role = "customer" | "provider";

export type User = {
  id: string;
  role: Role;
  fullName: string;
  email: string;
};

export type NewAccount = {
  role: Role;
  fullName: string;
  email: string;
  password: string;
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
  { id: "u-customer", role: "customer", fullName: "Nadia Berrada", email: "client@m3allem.ma" },
  { id: "u-provider", role: "provider", fullName: "Fatima Zahra", email: "cleaner@m3allem.ma" },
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

async function findUser(email: string): Promise<StoredUser | undefined> {
  const wanted = email.trim().toLowerCase();
  const demo = DEMO_ACCOUNTS.find((u) => u.email === wanted);
  if (demo) return { ...demo, passwordHash: await hash(DEMO_PASSWORD) };
  return readUsers().find((u) => u.email === wanted);
}

function findById(id: string): User | undefined {
  return [...DEMO_ACCOUNTS, ...readUsers()].find((u) => u.id === id);
}

function publicUser({ id, role, fullName, email }: User): User {
  return { id, role, fullName, email };
}

/* A real access token is a signed JWT that expires after ~15 minutes. */
function fakeToken(userId: string): string {
  return `fake.${userId}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------------- the endpoints ---------------- */

/* POST /api/v1/auth/register
   201 { user }  — no token: the account exists, the user logs in next.
   400 INVALID_REGISTRATION · 409 INVALID_REGISTRATION (EMAIL_ALREADY_IN_USE) */
export async function register(input: NewAccount): Promise<{ user: User }> {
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
  };
  saveUsers([...readUsers(), { ...user, passwordHash: await hash(input.password) }]);
  return { user };
}

/* POST /api/v1/auth/login
   200 { accessToken, user } + Set-Cookie: refreshToken (HttpOnly)
   400 INVALID_LOGIN_INPUT · 401 INVALID_CREDENTIALS · 403 ACCOUNT_DISABLED
   Unknown email and wrong password give the same answer, so nobody can use
   this form to find out who has an account. */
export async function login(email: string, password: string): Promise<{ accessToken: string; user: User }> {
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
export async function refresh(): Promise<{ accessToken: string }> {
  await wait(300);
  const userId = readSession();
  if (!userId || !findById(userId)) throw new ApiError(401, "NO_SESSION");
  return { accessToken: fakeToken(userId) };
}

/* GET /api/v1/auth/me — who the access token belongs to.
   200 { user } · 401 UNAUTHORIZED */
export async function me(accessToken: string): Promise<{ user: User }> {
  await wait(200);
  const user = findById(accessToken.replace(/^fake\./, ""));
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  return { user: publicUser(user) };
}

/* POST /api/v1/auth/logout — revokes the refresh token, clears the cookie. 204 */
export async function logout(): Promise<void> {
  await wait(200);
  writeSession(null);
}
