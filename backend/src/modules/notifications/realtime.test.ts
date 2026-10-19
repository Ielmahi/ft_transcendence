import { once } from "node:events";
import type { FastifyInstance } from "fastify";
import { SignJWT } from "jose";
import WebSocket from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";
import { BookingService } from "../bookings/service.ts";

const queries = vi.hoisted(() => ({
  findUser: vi.fn(), findActors: vi.fn(), findBooking: vi.fn(), findProvider: vi.fn(), createBooking: vi.fn(),
  updateBooking: vi.fn(), createNotification: vi.fn(), transaction: vi.fn()
}));
vi.mock("../../lib/db.ts", () => ({
  db: { user: { findUnique: queries.findUser, findMany: queries.findActors }, booking: { findUnique: queries.findBooking }, $transaction: queries.transaction }
}));

const customerId = "11111111-1111-4111-8111-111111111111";
const cleanerId = "22222222-2222-4222-8222-222222222222";
const outsiderId = "33333333-3333-4333-8333-333333333333";
const bookingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const providerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const cityId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const secret = "notification-realtime-tests-only-not-production";
const input = { providerId, cityId, address: "Temporary test address", hours: 2, scheduledAt: "2027-01-01T10:00:00Z" };
const booking = { id: bookingId, customerId, providerId, status: "requested", provider: { userId: cleanerId } };
const saved = { id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", createdAt: new Date("2026-10-15T12:00:00Z"), readAt: null };
const tx = {
  providerProfile: { findUnique: queries.findProvider },
  booking: { create: queries.createBooking, findUnique: queries.findBooking, update: queries.updateBooking },
  notification: { create: queries.createNotification }
};

describe("notification realtime through the real app and sockets", () => {
  let app: FastifyInstance;
  let address: string;
  let sockets: WebSocket[];

  async function connect(userId: string, path = "/ws/notifications", accessToken?: string) {
    const token = accessToken ?? await createAccessToken(userId);
    const socket = new WebSocket(address + path, ["notifications", `auth.${token}`]);
    sockets.push(socket);
    const [data] = await once(socket, "message", { signal: AbortSignal.timeout(10000) });
    expect(JSON.parse(data.toString())).toEqual({ type: "notifications.connected", userId });
    expect(socket.protocol).toBe("notifications");
    const events: unknown[] = [];
    socket.on("message", data => events.push(JSON.parse(data.toString())));
    return { socket, events };
  }
  async function flush(socket: WebSocket) {
    const pong = once(socket, "pong", { signal: AbortSignal.timeout(10000) });
    socket.ping();
    await pong;
  }
  async function create() {
    return app.inject({ method: "POST", url: "/api/v1/bookings", headers: { "x-user-id": customerId }, payload: input });
  }
  async function denied(protocols: string[], status = 401, headers: Record<string, string> = {}) {
    const socket = new WebSocket(address + `/ws/notifications?userId=${cleanerId}`, protocols, { headers, handshakeTimeout: 10000 });
    sockets.push(socket);
    await expect(once(socket, "open")).rejects.toThrow(`Unexpected server response: ${status}`);
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", secret);
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    sockets = [];
    queries.findUser.mockImplementation(async ({ where }) => ({ id: where.id, status: "active" }));
    queries.findActors.mockImplementation(async ({ where }) => where.id.in.map((id: string) => ({ id, fullName: "Test actor" })));
    queries.findBooking.mockResolvedValue(booking);
    queries.findProvider.mockResolvedValue({ id: providerId, userId: cleanerId, isAvailable: true, hourlyRate: 60 });
    queries.createBooking.mockResolvedValue(booking);
    queries.updateBooking.mockImplementation(async ({ data }) => ({ ...booking, ...data }));
    queries.createNotification.mockImplementation(async ({ data }) => ({ ...saved, ...data }));
    queries.transaction.mockImplementation(async work => work(tx));
    app = await buildApp();
    address = (await app.listen({ host: "127.0.0.1", port: 0 })).replace("http:", "ws:");
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    for (const socket of sockets) socket.terminate();
    await app.close();
    vi.unstubAllEnvs();
  });

  it("publishes only after commit, to every recipient tab and no other user", async () => {
    const first = await connect(cleanerId);
    const second = await connect(cleanerId, "/ws/notifications/");
    const customer = await connect(customerId);
    const outsider = await connect(outsiderId);
    let commit!: () => void;
    let saving!: () => void;
    const pending = new Promise<void>(resolve => { saving = resolve; });
    queries.transaction.mockImplementationOnce(async work => {
      const result = await work(tx);
      saving();
      await new Promise<void>(resolve => { commit = resolve; });
      return result;
    });
    const response = create();
    await pending;
    await flush(first.socket);
    expect(first.events).toEqual([]);
    commit();
    expect((await response).statusCode).toBe(201);
    for (const client of [first, second, customer, outsider]) await flush(client.socket);
    const event = { type: "notification.created", notification: {
      ...saved, createdAt: saved.createdAt.toISOString(), userId: cleanerId,
      type: "booking_requested", payload: { bookingId, customerId, actorName: "Test actor" }
    } };
    expect(first.events).toEqual([event]);
    expect(second.events).toEqual([event]);
    expect(customer.events).toEqual([]);
    expect(outsider.events).toEqual([]);
    expect(queries.createNotification).toHaveBeenCalledTimes(1);
  });

  it.each([
    { action: "accept", status: "accepted", actor: cleanerId, recipient: customerId },
    { action: "decline", status: "declined", actor: cleanerId, recipient: customerId },
    { action: "cancel", status: "cancelled", actor: customerId, recipient: cleanerId },
    { action: "complete", status: "completed", actor: cleanerId, recipient: customerId }
  ])("delivers booking $action to the other participant", async ({ action, status, actor, recipient }) => {
    if (action === "complete") queries.findBooking.mockResolvedValue({ ...booking, status: "accepted" });
    const client = await connect(recipient);
    const response = await app.inject({ method: "POST", url: `/api/v1/bookings/${bookingId}/${action}`, headers: { "x-user-id": actor } });
    expect(response.statusCode).toBe(200);
    expect(response.json().status).toBe(status);
    await flush(client.socket);
    expect(client.events).toEqual([{ type: "notification.created", notification: {
      ...saved, createdAt: saved.createdAt.toISOString(), userId: recipient,
      type: `booking_${status}`, payload: { bookingId, actorId: actor, actorName: "Test actor" }
    } }]);
  });

  it.each(["save", "commit"])("sends nothing when the transaction fails during %s", async phase => {
    const client = await connect(cleanerId);
    if (phase === "save") queries.createNotification.mockRejectedValue(new Error("Save failed"));
    else queries.transaction.mockImplementationOnce(async work => { await work(tx); throw new Error("Commit failed"); });
    expect((await create()).statusCode).toBe(500);
    await flush(client.socket);
    expect(client.events).toEqual([]);
  });

  it.each([null, { id: cleanerId, status: "banned" }])("blocks a removed or banned recipient before delivery", async account => {
    const client = await connect(cleanerId);
    queries.findUser.mockResolvedValue(account);
    const closed = once(client.socket, "close");
    expect((await create()).statusCode).toBe(201);
    const [code] = await closed;
    expect(code).toBe(1008);
    expect(client.events).toEqual([]);
  });

  it("closes on account lookup failure while preserving booking success", async () => {
    const client = await connect(cleanerId);
    queries.findUser.mockRejectedValue(new Error("Database temporarily unavailable"));
    const closed = once(client.socket, "close");
    expect((await create()).statusCode).toBe(201);
    expect((await closed)[0]).toBe(1011);
    expect(client.events).toEqual([]);
  });

  it.each(["throw", "callback"])("keeps delivering when one socket fails via %s", async mode => {
    const broken = await connect(cleanerId);
    const serverSocket = Array.from(app.websocketServer.clients)[0]!;
    const healthy = await connect(cleanerId);
    vi.spyOn(serverSocket, "send").mockImplementation((_data, options, callback) => {
      const error = new Error("Broken connection");
      if (mode === "throw") throw error;
      const done = typeof options === "function" ? options : callback;
      queueMicrotask(() => done?.(error));
    });
    const closed = once(broken.socket, "close");
    expect((await create()).statusCode).toBe(201);
    await closed;
    await flush(healthy.socket);
    expect(healthy.events).toHaveLength(1);
  });

  it("uses the token identity despite a different user ID in the URL", async () => {
    const client = await connect(customerId, `/ws/notifications?userId=${cleanerId}`);
    expect((await create()).statusCode).toBe(201);
    await flush(client.socket);
    expect(client.events).toEqual([]);
  });

  it("saves offline notifications without a delivery lookup, including after disconnect", async () => {
    const client = await connect(cleanerId);
    const serverSocket = Array.from(app.websocketServer.clients)[0]!;
    const closed = once(serverSocket, "close");
    client.socket.close();
    await closed;
    queries.findUser.mockClear();
    expect((await create()).statusCode).toBe(201);
    expect(queries.createNotification).toHaveBeenCalledTimes(1);
    expect(queries.findUser).not.toHaveBeenCalled();
  });

  it("rechecks expiry before sending even if the expiry timer has not run", async () => {
    const client = await connect(cleanerId);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 3600000);
    const closed = once(client.socket, "close");
    expect((await create()).statusCode).toBe(201);
    expect((await closed)[0]).toBe(1008);
    expect(client.events).toEqual([]);
  });

  it("closes an idle connection when its token expires", async () => {
    const accessToken = await new SignJWT({ tokenType: "access" }).setProtectedHeader({ alg: "HS256" })
      .setSubject(cleanerId).setExpirationTime(Math.floor(Date.now() / 1000) + 2).sign(new TextEncoder().encode(secret));
    const client = await connect(cleanerId, "/ws/notifications", accessToken);
    const [code, reason] = await once(client.socket, "close", { signal: AbortSignal.timeout(5000) });
    expect(code).toBe(1008);
    expect(reason.toString()).toBe("Access token expired");
  });

  it("does not allow clients to create notifications by sending messages", async () => {
    const client = await connect(customerId);
    const closed = once(client.socket, "close");
    client.socket.send(JSON.stringify({ userId: cleanerId, type: "notification.created" }));
    expect((await closed)[0]).toBe(1008);
    expect(queries.createNotification).not.toHaveBeenCalled();
  });

  it("rejects missing credentials, forged identities, and the chat protocol", async () => {
    await denied([], 401, { "x-user-id": customerId });
    const token = await createAccessToken(customerId);
    await denied(["chat", `auth.${token}`]);
    await denied(["notifications", `auth.${token}`], 401, { authorization: "Basic forged" });
  });

  it.each([
    { label: "expired", expiry: "-1s" }, { label: "wrong signature", key: "incorrect-secret-for-realtime-tests-only" },
    { label: "refresh", type: "refresh" }, { label: "invalid subject", subject: "invalid-id" }
  ])("rejects a token with $label", async options => {
    const token = await new SignJWT({ tokenType: options.type ?? "access" }).setProtectedHeader({ alg: "HS256" })
      .setSubject(options.subject ?? customerId).setExpirationTime(options.expiry ?? "5m")
      .sign(new TextEncoder().encode(options.key ?? secret));
    await denied(["notifications", `auth.${token}`]);
    expect(queries.findUser).not.toHaveBeenCalled();
  });

  it("also accepts Bearer credentials for non-browser clients", async () => {
    const token = await createAccessToken(customerId);
    const socket = new WebSocket(address + "/ws/notifications", { headers: { authorization: `Bearer ${token}` } });
    sockets.push(socket);
    expect(JSON.parse((await once(socket, "message"))[0].toString()).userId).toBe(customerId);
  });

  it("keeps chat protocol negotiation working", async () => {
    const token = await createAccessToken(customerId);
    const socket = new WebSocket(`${address}/ws/chat/bookings/${bookingId}`, ["chat", `auth.${token}`]);
    sockets.push(socket);
    expect(JSON.parse((await once(socket, "message"))[0].toString()).type).toBe("chat.connected");
    expect(socket.protocol).toBe("chat");
  });

  it("preserves the booking response when a publisher unexpectedly throws", async () => {
    const log = vi.fn();
    const service = new BookingService(async () => { throw new Error("Publisher unavailable"); }, log);
    await expect(service.create(customerId, input)).resolves.toEqual(booking);
    expect(log).toHaveBeenCalledOnce();
  });
});
