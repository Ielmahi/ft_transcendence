import { once } from "node:events";
import type { FastifyInstance } from "fastify";
import WebSocket from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";
import { createChatRooms } from "./rooms.ts";

const queries = vi.hoisted(() => ({
  findUser: vi.fn(), findBooking: vi.fn(), createMessage: vi.fn()
}));

vi.mock("../../lib/db.ts", () => ({
  db: {
    user: { findUnique: queries.findUser },
    booking: { findUnique: queries.findBooking },
    message: { create: queries.createMessage }
  }
}));

const bookingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherBookingId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const customerId = "22222222-2222-4222-8222-222222222222";
const cleanerId = "33333333-3333-4333-8333-333333333333";
const outsiderId = "44444444-4444-4444-8444-444444444444";
const savedMessage = {
  id: "55555555-5555-4555-8555-555555555555", bookingId,
  senderId: customerId, body: "Hello!", readAt: null,
  createdAt: new Date("2026-10-12T10:00:00Z")
};

describe("saved message broadcasting through the real app", () => {
  let app: FastifyInstance;
  let address: string;
  let sockets: WebSocket[];

  async function connect(userId: string, id = bookingId) {
    const token = await createAccessToken(userId);
    const socket = new WebSocket(`${address}/ws/chat/bookings/${id}`, ["chat", `auth.${token}`]);
    sockets.push(socket);
    await once(socket, "message"); // Consume chat.connected before collecting messages.
    const events: unknown[] = [];
    socket.on("message", data => events.push(JSON.parse(data.toString())));
    return { socket, events };
  }

  // A pong arrives after earlier frames on this connection. This lets us check
  // for unwanted messages without arbitrary sleeps or timing assumptions.
  async function flush(socket: WebSocket) {
    const pong = once(socket, "pong");
    socket.ping();
    await pong;
  }

  async function post(text = "Hello!", userId = customerId) {
    const token = await createAccessToken(userId);
    return app.inject({
      method: "POST", url: `/api/v1/chat/bookings/${bookingId}/messages`,
      headers: { authorization: `Bearer ${token}` }, payload: { text }
    });
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", "broadcast-tests-only-not-for-production");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    sockets = [];
    queries.findUser.mockImplementation(async ({ where }) => ({ id: where.id, status: "active" }));
    queries.findBooking.mockImplementation(async ({ where }) => {
      if (where.id.toLowerCase() === bookingId) {
        return { customerId, provider: { userId: cleanerId } };
      }
      if (where.id.toLowerCase() === otherBookingId) {
        return { customerId: outsiderId, provider: { userId: cleanerId } };
      }
      return null;
    });
    queries.createMessage.mockImplementation(async ({ data }) => ({ ...savedMessage, ...data }));
    app = await buildApp();
    address = (await app.listen({ host: "127.0.0.1", port: 0 })).replace("http:", "ws:");
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const socket of sockets) socket.terminate();
    await app.close();
    vi.unstubAllEnvs();
  });

  it("waits for saving, then reaches all booking sockets and no other booking", async () => {
    const customer = await connect(customerId);
    const cleaner = await connect(cleanerId, bookingId.toUpperCase());
    const secondTab = await connect(customerId);
    const otherBooking = await connect(outsiderId, otherBookingId);
    let finishSave!: () => void;
    let savingStarted!: () => void;
    const saving = new Promise<void>(resolve => { savingStarted = resolve; });
    queries.createMessage.mockImplementationOnce(({ data }) => new Promise(resolve => {
      finishSave = () => resolve({ ...savedMessage, ...data });
      savingStarted();
    }));

    const responsePromise = post("  Hello!  ");
    await saving;
    await flush(customer.socket);
    expect(customer.events).toEqual([]);
    finishSave();
    const response = await responsePromise;
    expect(response.statusCode).toBe(201);
    expect(response.json().message).toEqual({
      ...savedMessage, createdAt: savedMessage.createdAt.toISOString()
    });
    for (const connection of [customer, cleaner, secondTab, otherBooking]) {
      await flush(connection.socket);
    }
    const event = { type: "chat.message", bookingId, message: response.json().message };
    expect(customer.events).toEqual([event]);
    expect(cleaner.events).toEqual([event]);
    expect(secondTab.events).toEqual([event]);
    expect(otherBooking.events).toEqual([]);
    expect(queries.createMessage).toHaveBeenCalledTimes(1);
  });

  it("does not broadcast when saving fails", async () => {
    const customer = await connect(customerId);
    queries.createMessage.mockRejectedValue(new Error("Database unavailable"));
    expect((await post()).statusCode).toBe(500);
    await flush(customer.socket);
    expect(customer.events).toEqual([]);
  });

  it.each([
    { label: "invalid text", text: " ", userId: customerId, status: 400 },
    { label: "outsider", text: "Hello!", userId: outsiderId, status: 403 }
  ])("does not broadcast a rejected request: $label", async ({ text, userId, status }) => {
    const customer = await connect(customerId);
    expect((await post(text, userId)).statusCode).toBe(status);
    await flush(customer.socket);
    expect(customer.events).toEqual([]);
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it.each(["throw", "callback"])("keeps the saved response and other deliveries when send fails via %s", async mode => {
    const broken = await connect(customerId);
    const serverSocket = Array.from(app.websocketServer.clients)[0]!;
    const cleaner = await connect(cleanerId);
    vi.spyOn(serverSocket, "send").mockImplementation((_data, options, callback) => {
      const error = new Error("Connection failed");
      if (mode === "throw") throw error;
      const done = typeof options === "function" ? options : callback;
      queueMicrotask(() => done?.(error));
    });
    const closed = once(broken.socket, "close");

    const response = await post();
    expect(response.statusCode).toBe(201);
    await closed;
    await flush(cleaner.socket);
    expect(cleaner.events).toEqual([
      { type: "chat.message", bookingId, message: response.json().message }
    ]);
    expect(queries.createMessage).toHaveBeenCalledTimes(1);
  });

  it("skips and removes a stale closed socket", async () => {
    const customer = await connect(customerId);
    const serverSocket = Array.from(app.websocketServer.clients)[0]!;
    const closed = once(serverSocket, "close");
    customer.socket.close();
    await closed;

    const rooms = createChatRooms();
    rooms.addConnection(bookingId, serverSocket, Date.now() + 60_000);
    const send = vi.spyOn(serverSocket, "send");
    rooms.broadcastMessage(savedMessage);
    expect(send).not.toHaveBeenCalled();
    expect(rooms.getConnections(bookingId)).toEqual([]);
  });

  it("expires an idle connection, stops delivery, and allows reconnecting with a fresh token", async () => {
    vi.stubEnv("ACCESS_TOKEN_TTL", "3s");
    const expiring = await connect(customerId);
    const closed = once(expiring.socket, "close");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    const cleaner = await connect(cleanerId);
    const [code, reason] = await closed;
    expect(code).toBe(1008);
    expect(reason.toString()).toBe("Access token expired");

    const response = await post();
    expect(response.statusCode).toBe(201);
    await flush(cleaner.socket);
    expect(expiring.events).toEqual([]);
    expect(cleaner.events).toEqual([
      { type: "chat.message", bookingId, message: response.json().message }
    ]);
    const reconnected = await connect(customerId);
    expect(reconnected.socket.readyState).toBe(WebSocket.OPEN);
  });

  it("skips an expired socket even before its timer runs", async () => {
    const customer = await connect(customerId);
    const serverSocket = Array.from(app.websocketServer.clients)[0]!;
    const rooms = createChatRooms();
    rooms.addConnection(bookingId, serverSocket, Date.now());
    const closed = once(customer.socket, "close");
    const send = vi.spyOn(serverSocket, "send");

    rooms.broadcastMessage(savedMessage);

    expect(send).not.toHaveBeenCalled();
    expect(rooms.getConnections(bookingId)).toEqual([]);
    const [code] = await closed;
    expect(code).toBe(1008);
  });
});
