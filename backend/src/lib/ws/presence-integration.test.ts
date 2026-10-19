import { once } from "node:events";
import type { FastifyInstance } from "fastify";
import WebSocket from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../auth/tokens.ts";

const queries = vi.hoisted(() => ({ findUser: vi.fn(), findBooking: vi.fn(), findNotifications: vi.fn(), countUnread: vi.fn() }));
vi.mock("../db.ts", () => ({ db: {
  user: { findUnique: queries.findUser }, booking: { findUnique: queries.findBooking },
  notification: { findMany: queries.findNotifications, count: queries.countUnread }
} }));

const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const bookingId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

describe("presence through authenticated chat and notification sockets", () => {
  let app: FastifyInstance;
  let address: string;
  let sockets: WebSocket[];

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", "presence-integration-tests-only-not-production");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    queries.findUser.mockImplementation(async ({ where }) => ({ id: where.id, status: "active" }));
    queries.findBooking.mockResolvedValue({ customerId: userId, provider: { userId: otherId } });
    queries.findNotifications.mockResolvedValue([]);
    queries.countUnread.mockResolvedValue(0);
    sockets = [];
    app = await buildApp();
    await app.register(async plugin => {
      plugin.get("/presence-test", async request => ({ online: request.server.isUserOnline(userId) }));
    });
    address = (await app.listen({ host: "127.0.0.1", port: 0 })).replace("http:", "ws:");
  });
  afterEach(async () => {
    for (const socket of sockets) socket.terminate();
    await app.close();
    vi.unstubAllEnvs();
  });

  async function connect(id: string, chat = false, query = "") {
    const token = await createAccessToken(id);
    const path = chat ? `/ws/chat/bookings/${bookingId}` : "/ws/notifications";
    const socket = new WebSocket(address + path + query, [chat ? "chat" : "notifications", `auth.${token}`]);
    sockets.push(socket);
    await once(socket, "message", { signal: AbortSignal.timeout(10000) });
    return socket;
  }

  it("shares presence across notification and chat tabs, going offline after the last closes", async () => {
    const notifications = await connect(userId);
    const chat = await connect(userId, true);
    expect(app.isUserOnline(userId)).toBe(true);
    expect(app.isUserOnline(userId.toUpperCase())).toBe(true);
    const [first, second] = Array.from(app.websocketServer.clients);
    const firstClosed = once(first!, "close");
    notifications.close();
    await firstClosed;
    expect(app.isUserOnline(userId)).toBe(true);
    const secondClosed = once(second!, "close");
    chat.close();
    await secondClosed;
    expect(app.isUserOnline(userId)).toBe(false);
  });

  it("does not let an HTTP request or a forged user ID create presence", async () => {
    const token = await createAccessToken(userId);
    expect((await app.inject({ url: "/api/v1/notifications", headers: { authorization: `Bearer ${token}` } })).statusCode).toBe(200);
    expect(app.isUserOnline(userId)).toBe(false);
    await connect(otherId, false, `?userId=${userId}`);
    expect(app.isUserOnline(userId)).toBe(false);
    expect(app.isUserOnline(otherId)).toBe(true);
  });

  it.each([401, 403])("never tracks a connection rejected with %s", async status => {
    const token = await createAccessToken(userId);
    if (status === 403) queries.findUser.mockResolvedValue({ id: userId, status: "banned" });
    const socket = new WebSocket(address + "/ws/notifications", status === 401 ? [] : ["notifications", `auth.${token}`], {
      headers: { "x-user-id": userId }, handshakeTimeout: 10000
    });
    sockets.push(socket);
    await expect(once(socket, "open")).rejects.toThrow(`Unexpected server response: ${status}`);
    expect(app.isUserOnline(userId)).toBe(false);
  });

  it("keeps the helper available to backend plugins and isolates separate app instances", async () => {
    await connect(userId);
    expect((await app.inject({ url: "/presence-test" })).json()).toEqual({ online: true });
    const other = await buildApp();
    try { expect(other.isUserOnline(userId)).toBe(false); }
    finally { await other.close(); }
  });
});
