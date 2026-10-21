import { ApiError, type ErrorDetail } from "./errors";
import { getAccessToken, setAccessToken } from "./token";

/* Every call to the backend goes through here, so the rules live in one place:

   - paths are relative to /api/v1 (Vite's proxy in development, nginx in
     production, so the browser only ever talks to its own origin);
   - the access token, kept in memory (token.ts), goes in the Authorization
     header;
   - the refresh token is an HttpOnly cookie the browser sends by itself on
     /api/v1/auth/*; JavaScript never sees it;
   - a 401 means the access token expired (they live ~15 minutes): we get a
     new one from /auth/refresh and replay the request once;
   - an error answer becomes an ApiError with the server's code, which the
     screens translate. */

const BASE = "/api/v1";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

type Options = {
  /* A plain object is sent as JSON; FormData (file upload) as is. */
  body?: unknown;
  /* false for the calls that don't need a logged-in user (login, register…). */
  auth?: boolean;
};

/* One refresh at a time. The server rotates the refresh token on every use,
   so two refreshes sent together would make the second one fail (its cookie
   was just replaced) and log the user out. Everyone waits for the same one. */
let refreshing: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "same-origin" })
    .then(async (response) => {
      if (!response.ok) return null;
      const { accessToken } = (await response.json()) as { accessToken: string };
      setAccessToken(accessToken);
      return accessToken;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function send(method: Method, path: string, { body, auth = true }: Options, retried: boolean): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = getAccessToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { method, headers, body: payload, credentials: "same-origin" });
  } catch {
    /* No answer at all: offline, or the server is down. */
    throw new ApiError(0, "NETWORK_ERROR", "The server could not be reached.");
  }

  if (response.status === 401 && auth && !retried) {
    const fresh = await refreshAccessToken();
    if (fresh) return send(method, path, { body, auth }, true);
    setAccessToken(null);
  }
  return response;
}

/* The error in the agreed shape { error: { code, message, details } }. Some
   modules still answer { error: "text" }: those get a code from the status,
   so the screens show a sensible message anyway. */
async function toApiError(response: Response): Promise<ApiError> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    /* no JSON body */
  }
  const error = (data as { error?: unknown } | null)?.error;
  if (error && typeof error === "object" && "code" in error) {
    const { code, message, details } = error as { code: string; message?: string; details?: ErrorDetail[] };
    return new ApiError(response.status, code, message ?? code, Array.isArray(details) ? details : []);
  }
  const fallback: Record<number, string> = {
    400: "VALIDATION_FAILED",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    429: "TOO_MANY_REQUESTS",
  };
  const code = fallback[response.status] ?? "SERVER_ERROR";
  return new ApiError(response.status, code, typeof error === "string" ? error : code);
}

async function request<T>(method: Method, path: string, options: Options = {}): Promise<T> {
  const response = await send(method, path, options, false);
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, options?: Options) => request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: Options) => request<T>("POST", path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: Options) => request<T>("PATCH", path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: Options) => request<T>("PUT", path, { ...options, body }),
  delete: <T>(path: string, options?: Options) => request<T>("DELETE", path, options),
};
