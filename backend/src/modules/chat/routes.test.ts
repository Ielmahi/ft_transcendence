import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatRoutes } from "./routes.ts";

const queries = vi.hoisted(() => ({
  findBooking: vi.fn(),
  findCursorMessage: vi.fn(),
  findMessages: vi.fn()
}));

vi.mock("../../lib/db.ts", () => ({
  db: {
    booking: { findUnique: queries.findBooking },
    message: {
      findFirst: queries.findCursorMessage,
      findMany: queries.findMessages
    }
  }
}));

describe("chat message validation", () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = Fastify();
    await app.register(chatRoutes, { prefix: "/api/v1/chat" });
  });

  afterEach(async () => { await app.close(); });

  it.each([
    {},
    { text: "" },
    { text: " \t\n " },
    { text: 42 },
    { text: null },
    { text: false },
    { text: [] },
    { text: {} },
    null,
  ])("rejects invalid message body %j", async (body) => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/chat/messages",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify(body),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_MESSAGE");
  });

  it("rejects a missing request body", async () => {
    const response = await app.inject({ method: "POST", url: "/api/v1/chat/messages" });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_MESSAGE");
  });

  it("accepts text and removes surrounding whitespace", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/chat/messages",
      payload: { text: "  Hello from Boxee!  " },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ received: "Hello from Boxee!" });
  });

  it("requires authentication when no auth decorator is registered", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/chat/bookings/11111111-1111-4111-8111-111111111111/messages"
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("UNAUTHORIZED");
  });
});

describe("chat history endpoint", () => {
  let app: FastifyInstance;
  let authenticatedUserId: string | null;
  const bookingId = "11111111-1111-4111-8111-111111111111";
  const customerId = "22222222-2222-4222-8222-222222222222";
  const cleanerId = "33333333-3333-4333-8333-333333333333";
  const cursor = "44444444-4444-4444-8444-444444444444";
  const url = `/api/v1/chat/bookings/${bookingId}/messages`;
  const message = {
    id: cursor, bookingId, senderId: customerId, body: "Hello!",
    createdAt: new Date("2026-10-05T10:00:00Z"), readAt: null
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    authenticatedUserId = customerId;
    queries.findBooking.mockResolvedValue({ customerId, provider: { userId: cleanerId } });
    queries.findMessages.mockResolvedValue([message]);
    queries.findCursorMessage.mockResolvedValue({ id: cursor });

    app = Fastify();
    app.decorateRequest("user", null);
    // Simulate the trusted auth middleware, without accepting client-supplied IDs.
    app.addHook("onRequest", async request => {
      request.setDecorator("user", authenticatedUserId ? { id: authenticatedUserId } : null);
    });
    await app.register(chatRoutes, { prefix: "/api/v1/chat" });
  });

  afterEach(async () => { await app.close(); });

  it("rejects an unauthenticated caller even with a user ID in headers or query", async () => {
    authenticatedUserId = null;
    const response = await app.inject({
      method: "GET", url: `${url}?userId=${customerId}`,
      headers: { "x-user-id": customerId, authorization: `Bearer ${customerId}` }
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("UNAUTHORIZED");
    expect(queries.findBooking).not.toHaveBeenCalled();
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it.each([customerId, cleanerId])("returns saved messages to participant %s", async userId => {
    authenticatedUserId = userId;
    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      messages: [{ ...message, createdAt: message.createdAt.toISOString() }], nextCursor: null
    });
    expect(queries.findMessages).toHaveBeenCalledWith(expect.objectContaining({ take: 51 }));
  });

  it("returns an empty page for a booking with no messages", async () => {
    queries.findMessages.mockResolvedValue([]);
    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ messages: [], nextCursor: null });
  });

  it("converts the page size and returns a cursor when older messages exist", async () => {
    queries.findMessages.mockResolvedValue([message, { ...message, id: customerId }]);
    const response = await app.inject({ method: "GET", url: `${url}?limit=1` });

    expect(response.statusCode).toBe(200);
    expect(response.json().nextCursor).toBe(cursor);
    expect(response.json().messages).toHaveLength(1);
    expect(queries.findMessages).toHaveBeenCalledWith(expect.objectContaining({ take: 2 }));
  });

  it("passes the cursor to the service to fetch older messages", async () => {
    const response = await app.inject({ method: "GET", url: `${url}?limit=20&cursor=${cursor}` });

    expect(response.statusCode).toBe(200);
    expect(queries.findCursorMessage).toHaveBeenCalledWith({
      where: { id: cursor, bookingId }, select: { id: true }
    });
    expect(queries.findMessages).toHaveBeenCalledWith(expect.objectContaining({
      take: 21, cursor: { id: cursor }, skip: 1
    }));
  });

  it.each([
    "limit=0", "limit=101", "limit=-1", "limit=1.5", "limit=abc", "limit=",
    "limit=0x10", "limit=1&limit=2", "cursor=", "cursor=invalid",
    `cursor=${cursor}&cursor=${cursor}`, `userId=${cleanerId}`
  ])("rejects invalid query %s before database access", async query => {
    const response = await app.inject({ method: "GET", url: `${url}?${query}` });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_HISTORY_REQUEST");
    expect(queries.findBooking).not.toHaveBeenCalled();
  });

  it("rejects a malformed booking ID", async () => {
    const response = await app.inject({ method: "GET", url: url.replace(bookingId, "invalid") });

    expect(response.statusCode).toBe(400);
    expect(queries.findBooking).not.toHaveBeenCalled();
  });

  it.each(["outsider", "missing booking"])("denies access for %s", async scenario => {
    if (scenario === "outsider") authenticatedUserId = cursor;
    else queries.findBooking.mockResolvedValue(null);
    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("CHAT_ACCESS_DENIED");
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("rejects a cursor that is missing or belongs to another booking", async () => {
    queries.findCursorMessage.mockResolvedValue(null);
    const response = await app.inject({ method: "GET", url: `${url}?cursor=${cursor}` });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_HISTORY_CURSOR");
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("returns a generic 500 response when the database fails", async () => {
    queries.findMessages.mockRejectedValue(new Error("Private database details"));
    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Unable to load message history" }
    });
  });
});
