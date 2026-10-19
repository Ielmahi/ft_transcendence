import { once } from "node:events";
import Fastify, { type FastifyInstance } from "fastify";
import WebSocket from "ws";
import { SignJWT } from "jose";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { hashPassword } from "../../lib/auth/password.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";
import { identifyChatUser, type ChatUser } from "./auth.ts";

const queries = vi.hoisted(() => ({
  findUser: vi.fn(), findBooking: vi.fn(), findMessages: vi.fn(),
  createMessage: vi.fn(), createRefreshToken: vi.fn()
}));

vi.mock("../../lib/db.ts", () => ({
  db: {
    user: { findUnique: queries.findUser },
    booking: { findUnique: queries.findBooking },
    message: { findMany: queries.findMessages, create: queries.createMessage },
    refreshToken: { create: queries.createRefreshToken },
    $transaction: async (work: (tx: unknown) => unknown) => work({
      $queryRaw: async () => [],
      booking: { findUnique: queries.findBooking }, message: { create: queries.createMessage }
    })
  }
}));

const bookingId = "11111111-1111-4111-8111-111111111111";
const customerId = "22222222-2222-4222-8222-222222222222";
const cleanerId = "33333333-3333-4333-8333-333333333333";
const outsiderId = "44444444-4444-4444-8444-444444444444";
const historyUrl = `/api/v1/chat/bookings/${bookingId}/messages`;
const socketUrl = `/ws/chat/bookings/${bookingId}`;
const secret = "chat-auth-test-secret-not-for-production";
const password = "Test password for chat integration!";

async function signedToken(overrides: {
  subject?: string; type?: string; expiry?: string; key?: string;
} = {}) {
  return new SignJWT({ tokenType: overrides.type ?? "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(overrides.subject ?? customerId)
    .setExpirationTime(overrides.expiry ?? "5m")
    .sign(new TextEncoder().encode(overrides.key ?? secret));
}

describe("chat authentication through the real app and token verifier", () => {
  let app: FastifyInstance;
  let passwordHash: string;
  let sockets: WebSocket[];
  let socketAddress: string;

  function openSocket(protocols: string[] = [], headers: Record<string, string> = {}, query = "") {
    const socket = new WebSocket(socketAddress + socketUrl + query, protocols, { headers });
    sockets.push(socket);
    return socket;
  }

  beforeAll(async () => { passwordHash = await hashPassword(password); });

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", secret);
    vi.stubEnv("JWT_REFRESH_SECRET", "chat-refresh-test-secret-not-for-production");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("REFRESH_TOKEN_TTL", "30d");
    vi.stubEnv("LOG_LEVEL", "silent");
    sockets = [];
    queries.findUser.mockImplementation(async ({ where }) => ({
      id: where.id ?? customerId, email: "customer@example.invalid",
      fullName: "Chat customer", role: "customer", status: "active", passwordHash
    }));
    queries.findBooking.mockResolvedValue({ customerId, status: "accepted", provider: { userId: cleanerId } });
    queries.findMessages.mockResolvedValue([]);
    queries.createMessage.mockImplementation(async ({ data }) => ({ id: "saved-message", ...data }));
    app = await buildApp();
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    socketAddress = address.replace("http:", "ws:");
  });

  afterEach(async () => {
    for (const socket of sockets) socket.terminate();
    await app.close();
    vi.unstubAllEnvs();
  });

  it("uses a token issued by login to read history, without sharing identity between requests", async () => {
    const login = await app.inject({
      method: "POST", url: "/api/v1/auth/login",
      payload: { email: "customer@example.invalid", password }
    });
    expect(login.statusCode).toBe(200);
    const token = login.json().accessToken;
    const history = await app.inject({
      url: historyUrl, headers: { authorization: `Bearer ${token}` }
    });
    expect(history.statusCode).toBe(200);
    expect(history.json()).toEqual({ messages: [], nextCursor: null });

    const anonymous = await app.inject({ url: historyUrl });
    expect(anonymous.statusCode).toBe(401);
  });

  it("sends a message as the verified cleaner, ignoring a forged user ID", async () => {
    const token = await createAccessToken(cleanerId);
    const response = await app.inject({
      method: "POST", url: historyUrl,
      headers: { authorization: `Bearer ${token}`, "x-user-id": customerId },
      payload: { text: "Hello!" }
    });
    expect(response.statusCode).toBe(201);
    expect(response.json().message.senderId).toBe(cleanerId);
  });

  it("stores the verified expiry on the chat request without using client-supplied values", async () => {
    const expiry = Math.floor(Date.now() / 1000) + 300;
    const token = await new SignJWT({ tokenType: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(customerId)
      .setExpirationTime(expiry)
      .sign(new TextEncoder().encode(secret));
    const probe = Fastify();
    probe.decorateRequest("user");
    probe.addHook("onRequest", identifyChatUser);
    probe.get("/context", request => request.getDecorator<ChatUser>("user"));

    try {
      const response = await probe.inject({
        url: "/context?expiresAt=9999999999999",
        headers: { authorization: `Bearer ${token}`, "x-expires-at": "9999999999999" }
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ id: customerId, expiresAt: expiry * 1000 });
    } finally {
      await probe.close();
    }
  });

  it.each(["GET", "POST"] as const)("rejects unauthenticated %s before accessing the database", async method => {
    const response = await app.inject({
      method, url: `${historyUrl}?userId=${customerId}`,
      headers: { "x-user-id": customerId }
    });
    expect(response.statusCode).toBe(401);
    expect(queries.findUser).not.toHaveBeenCalled();
    expect(queries.findBooking).not.toHaveBeenCalled();
  });

  it.each([
    { label: "expired", expiry: "-1s" },
    { label: "wrong signature", key: "different-secret-not-for-production" },
    { label: "refresh token", type: "refresh" },
    { label: "invalid subject", subject: "not-a-user-uuid" }
  ])("rejects a token with $label", async options => {
    const token = await signedToken(options);
    const response = await app.inject({
      url: historyUrl, headers: { authorization: `Bearer ${token}` }
    });
    expect(response.statusCode).toBe(401);
    expect(response.headers["www-authenticate"]).toBe("Bearer");
    expect(queries.findUser).not.toHaveBeenCalled();
  });

  it.each(["Basic abc", "Bearer broken", "Bearer"])("rejects malformed credentials %s", async authorization => {
    const response = await app.inject({ url: historyUrl, headers: { authorization } });
    expect(response.statusCode).toBe(401);
    expect(queries.findBooking).not.toHaveBeenCalled();
  });

  it.each([
    { account: null, status: 401 },
    { account: { id: customerId, status: "suspended" }, status: 403 }
  ])("rejects unavailable accounts with $status", async ({ account, status }) => {
    queries.findUser.mockResolvedValue(account);
    const token = await createAccessToken(customerId);
    const response = await app.inject({ url: historyUrl, headers: { authorization: `Bearer ${token}` } });
    expect(response.statusCode).toBe(status);
    expect(queries.findBooking).not.toHaveBeenCalled();
  });

  it("still denies a signed-in outsider access to another booking", async () => {
    const token = await createAccessToken(outsiderId);
    const response = await app.inject({ url: historyUrl, headers: { authorization: `Bearer ${token}` } });
    expect(response.statusCode).toBe(403);
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("returns a generic error if account lookup fails", async () => {
    queries.findUser.mockRejectedValue(new Error("private database details"));
    const token = await createAccessToken(customerId);
    const response = await app.inject({ url: historyUrl, headers: { authorization: `Bearer ${token}` } });
    expect(response.statusCode).toBe(500);
    expect(response.json().error.code).toBe("INTERNAL_ERROR");
    expect(response.body).not.toContain("private database details");
    expect(queries.findBooking).not.toHaveBeenCalled();
  });

  it("opens a browser-style WebSocket and negotiates chat without echoing the token", async () => {
    const token = await createAccessToken(customerId);
    const socket = openSocket(["chat", `auth.${token}`]);
    const [data] = await once(socket, "message");
    expect(socket.protocol).toBe("chat");
    expect(JSON.parse(data.toString())).toEqual({ type: "chat.connected", bookingId });
  });

  it("also accepts a verified Bearer token for a non-browser WebSocket client", async () => {
    const token = await createAccessToken(cleanerId);
    const socket = openSocket([], { authorization: `Bearer ${token}` });
    await once(socket, "open");
    expect(socket.readyState).toBe(WebSocket.OPEN);
  });

  it.each([
    { label: "expired token", subject: customerId, expiry: "-1s", status: 401 },
    { label: "outsider", subject: outsiderId, expiry: "5m", status: 403 }
  ])("rejects WebSocket upgrades for $label", async ({ subject, expiry, status }) => {
    const token = await signedToken({ subject, expiry });
    const socket = openSocket(["chat", `auth.${token}`], { "x-user-id": customerId });
    await expect(once(socket, "open")).rejects.toThrow(`Unexpected server response: ${status}`);
    expect(app.websocketServer.clients.size).toBe(0);
  });

  it("does not accept WebSocket tokens in the URL", async () => {
    const token = await createAccessToken(customerId);
    const socket = openSocket([], {}, `?token=${token}`);
    await expect(once(socket, "open"))
      .rejects.toThrow("Unexpected server response: 401");
    expect(queries.findUser).not.toHaveBeenCalled();
  });

  it("does not use protocol credentials to bypass an invalid Authorization header", async () => {
    const token = await createAccessToken(customerId);
    const socket = openSocket(["chat", `auth.${token}`], { authorization: "Bearer invalid" });
    await expect(once(socket, "open")).rejects.toThrow("Unexpected server response: 401");
    expect(queries.findUser).not.toHaveBeenCalled();
  });

  it("requires a Bearer header for HTTP even if WebSocket credentials are supplied", async () => {
    const token = await createAccessToken(customerId);
    const response = await app.inject({
      url: historyUrl, headers: { "sec-websocket-protocol": `chat, auth.${token}` }
    });
    expect(response.statusCode).toBe(401);
    expect(queries.findUser).not.toHaveBeenCalled();
  });

  it("keeps public ping and registration routes outside required chat authentication", async () => {
    expect((await app.inject({ url: "/api/v1/chat/ping" })).statusCode).toBe(200);
    const registration = await app.inject({ method: "POST", url: "/api/v1/auth/register", payload: {} });
    expect(registration.statusCode).toBe(400);
    expect(registration.json().error.code).toBe("INVALID_REGISTRATION");
  });
});
