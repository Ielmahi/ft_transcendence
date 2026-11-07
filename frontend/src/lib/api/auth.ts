import i18n, { LOCALES, type Locale } from "../../i18n";
import { api, refreshAccessToken } from "./client";
import { setAccessToken } from "./token";
import { ApiError } from "./errors";
import type { MyProviderProfile } from "./providers";

export type Role = "customer" | "provider";
export type { Locale };

export type User = {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  phone: string | null;
  locale: Locale;
  avatarUrl: string | null;
};

export type NewAccount = {
  role: Role;
  fullName: string;
  email: string;
  password: string;
  locale: Locale;
};

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
export const EMAIL_MAX = 254;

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

const knownUsers = new Map<string, User>();

export function knownUser(id: string): User | undefined {
  return knownUsers.get(id);
}

export async function register(input: NewAccount): Promise<{ user: User }> {
  const { role, fullName, email, password } = input;
  const data = await api.post<{ user: ServerUser }>(
    "/auth/register",
    { role, fullName: fullName.trim(), email: email.trim().toLowerCase(), password },
    { auth: false },
  );
  return { user: toUser(data.user) };
}

export async function login(email: string, password: string): Promise<{ accessToken: string; user: User }> {
  const data = await api.post<{ accessToken: string; user: ServerUser }>(
    "/auth/login",
    { email: email.trim().toLowerCase(), password },
    { auth: false },
  );
  setAccessToken(data.accessToken);
  const full = await api.get<{ user: ServerUser }>("/auth/me").catch(() => ({ user: data.user }));
  return { accessToken: data.accessToken, user: toUser(full.user) };
}

export async function refresh(): Promise<{ accessToken: string }> {
  const accessToken = await refreshAccessToken();
  if (!accessToken) throw new ApiError(401, "NO_SESSION");
  return { accessToken };
}

export async function me(): Promise<{ user: User; providerProfile: MyProviderProfile | null }> {
  const data = await api.get<{ user: ServerUser; providerProfile?: MyProviderProfile | null }>("/auth/me");
  if (data.user.avatarUrl === undefined) {
    const profile = await api
      .get<{ avatarUrl: string | null }>(`/users/${data.user.id}`)
      .catch(() => ({ avatarUrl: null }));
    data.user.avatarUrl = profile.avatarUrl;
  }
  return { user: toUser(data.user), providerProfile: data.providerProfile ?? null };
}

export async function logout(): Promise<void> {
  await api.post<void>("/auth/logout", undefined, { auth: false });
}
