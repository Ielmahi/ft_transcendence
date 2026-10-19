import { once } from "node:events";
import type { FastifyInstance } from "fastify";
import WebSocket from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";
import { getConversations, markConversationAsRead, sendMessage } from "./service.ts";

const q = vi.hoisted(() => ({ user: vi.fn(), users: vi.fn(), booking: vi.fn(), bookings: vi.fn(), read: vi.fn(), create: vi.fn(), lock: vi.fn() }));
vi.mock("../../lib/db.ts", () => ({ db: {
  user: { findUnique: q.user, findMany: q.users },
  booking: { findUnique: q.booking, findMany: q.bookings },
  message: { updateMany: q.read, create: q.create },
  $transaction: async (work: (tx: unknown) => unknown) => work({
    $queryRaw: q.lock, booking: { findUnique: q.booking }, message: { create: q.create }
  })
} }));
const customer = "11111111-1111-4111-8111-111111111111";
const cleaner = "22222222-2222-4222-8222-222222222222";
const outsider = "33333333-3333-4333-8333-333333333333";
const bookingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherBooking = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const message = { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", bookingId, senderId: cleaner,
  body: "Hello", readAt: null, createdAt: new Date("2026-10-19T10:00:00Z") };
const booking = { id: bookingId, customerId: customer, status: "accepted", createdAt: new Date("2026-10-18T10:00:00Z"),
  customer: { id: customer, fullName: "Boxee", avatarPath: null },
  provider: { userId: cleaner, user: { id: cleaner, fullName: "Cleaner", avatarPath: null } },
  messages: [message], _count: { messages: 3 } };

describe("conversation list and read status", () => {
  let app: FastifyInstance;
  let address: string;
  let sockets: WebSocket[];
  async function headers(userId = customer) { return { authorization: `Bearer ${await createAccessToken(userId)}` }; }
  async function connect(userId: string, notifications = false, id = bookingId) {
    const token = await createAccessToken(userId);
    const path = notifications ? "/ws/notifications" : `/ws/chat/bookings/${id}`;
    const socket = new WebSocket(address + path, [notifications ? "notifications" : "chat", `auth.${token}`]);
    sockets.push(socket);
    await once(socket, "message", { signal: AbortSignal.timeout(10000) });
    const events: any[] = [];
    socket.on("message", data => events.push(JSON.parse(data.toString())));
    return { socket, events };
  }
  async function flush(socket: WebSocket) {
    const pong = once(socket, "pong", { signal: AbortSignal.timeout(10000) });
    socket.ping();
    await pong;
  }
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", "conversation-tests-only-secret-not-production");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    sockets = [];
    q.user.mockImplementation(async ({ where }) => ({ id: where.id, status: "active" }));
    q.users.mockImplementation(async ({ where }) => where.id.in.map((id: string) => ({ id, status: "active" })));
    q.booking.mockImplementation(async ({ where }) => where.id === otherBooking
      ? { ...booking, id: otherBooking, customerId: outsider } : booking);
    q.bookings.mockResolvedValue([booking]);
    q.read.mockResolvedValue({ count: 3 });
    q.create.mockResolvedValue(message);
    app = await buildApp();
    address = (await app.listen({ host: "127.0.0.1", port: 0 })).replace("http:", "ws:");
  });
  afterEach(async () => {
    for (const socket of sockets) socket.terminate();
    await app.close();
    vi.unstubAllEnvs();
  });

  it("lists only the verified user's conversations with lastMessage and unreadCount", async () => {
    const response = await app.inject({ url: "/api/v1/chat/conversations", headers: { ...await headers(), "x-user-id": outsider } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ conversations: [{ bookingId, status: "accepted", unreadCount: 3,
      lastMessage: { ...message, createdAt: message.createdAt.toISOString() },
      otherUser: { id: cleaner, fullName: "Cleaner", avatarUrl: null } }] });
    expect(q.bookings).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ OR: [{ customerId: customer }, { provider: { userId: customer } }] }),
      select: expect.objectContaining({ _count: { select: { messages: { where: { senderId: { not: customer }, readAt: null } } } } })
    }));
  });

  it("shows the customer as the other user to the provider", async () => {
    const result = await getConversations(cleaner);
    expect(result.conversations[0]?.otherUser.id).toBe(customer);
  });

  it("sorts by latest message and supports accepted conversations without messages", async () => {
    q.bookings.mockResolvedValue([
      { ...booking, id: otherBooking, messages: [], _count: { messages: 0 } }, booking
    ]);
    const result = await getConversations(customer);
    expect(result.conversations.map(item => item.bookingId)).toEqual([bookingId, otherBooking]);
    expect(result.conversations[1]).toMatchObject({ unreadCount: 0, lastMessage: null });
  });

  it("requires authentication for conversation lists and marking read", async () => {
    expect((await app.inject({ url: "/api/v1/chat/conversations" })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: `/api/v1/chat/bookings/${bookingId}/read`, headers: { "x-user-id": customer } })).statusCode).toBe(401);
    expect(q.bookings).not.toHaveBeenCalled();
    expect(q.read).not.toHaveBeenCalled();
  });

  it("marks only incoming unread messages and emits chat.read plus private conversation updates", async () => {
    const ownChat = await connect(customer);
    const otherChat = await connect(cleaner);
    const isolatedChat = await connect(outsider, false, otherBooking);
    const ownGlobal = await connect(customer, true);
    const otherGlobal = await connect(cleaner, true);
    const isolatedGlobal = await connect(outsider, true);
    const response = await app.inject({ method: "POST", url: `/api/v1/chat/bookings/${bookingId}/read`, headers: await headers() });
    expect(response.statusCode).toBe(200);
    expect(response.json().updatedCount).toBe(3);
    expect(q.read).toHaveBeenCalledWith({ where: { bookingId, senderId: { not: customer }, readAt: null,
      createdAt: { lte: expect.any(Date) } }, data: { readAt: expect.any(Date) } });
    for (const client of [ownChat, otherChat, isolatedChat, ownGlobal, otherGlobal, isolatedGlobal]) await flush(client.socket);
    const readEvent = { type: "chat.read", bookingId, userId: customer, readAt: response.json().readAt };
    expect(ownChat.events).toEqual([readEvent]);
    expect(otherChat.events).toEqual([readEvent]);
    expect(isolatedChat.events).toEqual([]);
    expect(ownGlobal.events).toEqual([{ type: "chat.updated", bookingId }]);
    expect(otherGlobal.events).toEqual([{ type: "chat.updated", bookingId }]);
    expect(isolatedGlobal.events).toEqual([]);
  });

  it("does not emit read events again when nothing changed", async () => {
    q.read.mockResolvedValue({ count: 0 });
    const client = await connect(customer);
    expect((await app.inject({ method: "POST", url: `/api/v1/chat/bookings/${bookingId}/read`, headers: await headers() })).statusCode).toBe(200);
    await flush(client.socket);
    expect(client.events).toEqual([]);
  });

  it("does not mark someone else's conversation as read", async () => {
    await expect(markConversationAsRead(bookingId, outsider)).rejects.toMatchObject({ code: "CHAT_ACCESS_DENIED" });
    const response = await app.inject({ method: "POST", url: `/api/v1/chat/bookings/${bookingId}/read`, headers: await headers(outsider) });
    expect(response.statusCode).toBe(403);
    expect(q.read).not.toHaveBeenCalled();
  });

  it("rejects invalid IDs before attempting a read update", async () => {
    expect((await app.inject({ method: "POST", url: "/api/v1/chat/bookings/invalid/read", headers: await headers() })).statusCode).toBe(400);
    expect(q.read).not.toHaveBeenCalled();
    await expect(getConversations(undefined as unknown as string)).rejects.toMatchObject({ code: "INVALID_USER_ID" });
    expect(q.bookings).not.toHaveBeenCalled();
  });

  it("publishes a conversation update to both users when a new message is saved", async () => {
    const first = await connect(customer, true);
    const second = await connect(cleaner, true);
    const other = await connect(outsider, true);
    const response = await app.inject({ method: "POST", url: `/api/v1/chat/bookings/${bookingId}/messages`, headers: await headers(), payload: { text: "Hello" } });
    expect(response.statusCode).toBe(201);
    expect(q.lock).toHaveBeenCalledExactlyOnceWith(expect.arrayContaining([
      "SELECT id FROM bookings WHERE id = ", "::uuid FOR UPDATE"
    ]), bookingId);
    for (const client of [first, second, other]) await flush(client.socket);
    expect(first.events).toEqual([{ type: "chat.updated", bookingId }]);
    expect(second.events).toEqual([{ type: "chat.updated", bookingId }]);
    expect(other.events).toEqual([]);
  });

  it("does not emit a read event if saving the read state fails", async () => {
    const client = await connect(customer);
    q.read.mockRejectedValue(new Error("private database details"));
    const response = await app.inject({ method: "POST", url: `/api/v1/chat/bookings/${bookingId}/read`, headers: await headers() });
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain("private database details");
    await flush(client.socket);
    expect(client.events).toEqual([]);
  });

  it("enforces message length at the service boundary too", async () => {
    await expect(sendMessage(bookingId, customer, "a".repeat(2001))).rejects.toMatchObject({ code: "INVALID_MESSAGE" });
    expect(q.create).not.toHaveBeenCalled();
  });

  it("returns an empty conversation list and does not leak database errors", async () => {
    q.bookings.mockResolvedValueOnce([]);
    const empty = await app.inject({ url: "/api/v1/chat/conversations", headers: await headers() });
    expect(empty.json()).toEqual({ conversations: [] });
    q.bookings.mockRejectedValueOnce(new Error("private database details"));
    const failed = await app.inject({ url: "/api/v1/chat/conversations", headers: await headers() });
    expect(failed.statusCode).toBe(500);
    expect(failed.body).not.toContain("private database details");
  });

  it("blocks a disabled account before listing or marking anything read", async () => {
    q.user.mockResolvedValue({ id: customer, status: "banned" });
    expect((await app.inject({ url: "/api/v1/chat/conversations", headers: await headers() })).statusCode).toBe(403);
    expect((await app.inject({ method: "POST", url: `/api/v1/chat/bookings/${bookingId}/read`, headers: await headers() })).statusCode).toBe(403);
    expect(q.bookings).not.toHaveBeenCalled();
    expect(q.read).not.toHaveBeenCalled();
  });
});
