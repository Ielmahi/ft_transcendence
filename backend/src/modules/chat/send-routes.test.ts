import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatRoutes } from "./routes.ts";
import { createChatRooms } from "./rooms.ts";

const queries = vi.hoisted(() => ({
  findBooking: vi.fn(),
  createMessage: vi.fn()
}));

vi.mock("../../lib/db.ts", () => ({
  db: {
    booking: { findUnique: queries.findBooking },
    message: { create: queries.createMessage },
    $transaction: async (work: (tx: unknown) => unknown) => work({
      $queryRaw: async () => [],
      booking: { findUnique: queries.findBooking }, message: { create: queries.createMessage }
    })
  }
}));

describe("send chat message endpoint", () => {
  let app: FastifyInstance;
  let authenticatedUserId: string | null;
  const bookingId = "11111111-1111-4111-8111-111111111111";
  const customerId = "22222222-2222-4222-8222-222222222222";
  const cleanerId = "33333333-3333-4333-8333-333333333333";
  const providerProfileId = "44444444-4444-4444-8444-444444444444";
  const outsiderId = "55555555-5555-4555-8555-555555555555";
  const url = `/api/v1/chat/bookings/${bookingId}/messages`;
  const message = {
    id: "66666666-6666-4666-8666-666666666666", bookingId,
    senderId: customerId, body: "Hello!",
    createdAt: new Date("2026-10-05T10:00:00Z"), readAt: null
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    authenticatedUserId = customerId;
    queries.findBooking.mockResolvedValue({
      customerId, status: "accepted", providerId: providerProfileId, provider: { userId: cleanerId }
    });
    queries.createMessage.mockImplementation(async ({ data }) => ({ ...message, ...data }));

    app = Fastify();
    app.decorateRequest("user", null as any);
    // Simulate trusted middleware until the team's token verification is ready.
    app.addHook("onRequest", async request => {
      request.setDecorator("user", authenticatedUserId ? { id: authenticatedUserId } : null);
    });
    await app.register(chatRoutes, { prefix: "/api/v1/chat", rooms: createChatRooms() });
  });

  afterEach(async () => { await app.close(); });

  it.each(["requested", "declined", "cancelled", "completed"])("does not send on a %s booking", async status => {
    queries.findBooking.mockResolvedValue({ customerId, status, provider: { userId: cleanerId } });
    const response = await app.inject({ method: "POST", url, payload: { text: "Hello!" } });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("CHAT_CLOSED");
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it("accepts 2000 trimmed characters and rejects 2001 before querying the DB", async () => {
    expect((await app.inject({ method: "POST", url, payload: { text: ` ${"a".repeat(2000)} ` } })).statusCode).toBe(201);
    queries.findBooking.mockClear();
    queries.createMessage.mockClear();
    expect((await app.inject({ method: "POST", url, payload: { text: "a".repeat(2001) } })).statusCode).toBe(400);
    expect(queries.findBooking).not.toHaveBeenCalled();
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it.each([customerId, cleanerId])("saves a trimmed message for participant %s", async userId => {
    authenticatedUserId = userId;
    const response = await app.inject({
      method: "POST", url, payload: { text: "  Hello! \n" }
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      message: { ...message, senderId: userId, createdAt: message.createdAt.toISOString() }
    });
    expect(queries.createMessage).toHaveBeenCalledExactlyOnceWith({
      data: { bookingId, senderId: userId, body: "Hello!" }
    });
  });

  it("requires authentication even when the client supplies a user ID", async () => {
    authenticatedUserId = null;
    const response = await app.inject({
      method: "POST", url: `${url}?userId=${customerId}`,
      headers: { "x-user-id": customerId, authorization: `Bearer ${customerId}` },
      payload: { text: "Hello!", senderId: customerId }
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("UNAUTHORIZED");
    expect(queries.findBooking).not.toHaveBeenCalled();
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it("uses the verified sender despite a different ID in headers or query", async () => {
    const response = await app.inject({
      method: "POST", url: `${url}?userId=${cleanerId}`,
      headers: { "x-user-id": cleanerId }, payload: { text: "Hello!" }
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().message.senderId).toBe(customerId);
    expect(queries.createMessage).toHaveBeenCalledWith({
      data: { bookingId, senderId: customerId, body: "Hello!" }
    });
  });

  it.each([
    {}, { text: "" }, { text: " \t\n " }, { text: 42 }, { text: null },
    { text: false }, { text: [] }, { text: {} }, null, [], "Hello!",
    { text: "Hello!", senderId: cleanerId }, { text: "Hello!", userId: cleanerId },
    { text: "Hello!", bookingId }
  ])("rejects invalid body %j before database access", async body => {
    const response = await app.inject({
      method: "POST", url, headers: { "content-type": "application/json" },
      payload: JSON.stringify(body)
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_MESSAGE");
    expect(queries.findBooking).not.toHaveBeenCalled();
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it("rejects a missing body", async () => {
    const response = await app.inject({ method: "POST", url });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_MESSAGE");
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it("rejects a malformed booking ID before database access", async () => {
    const response = await app.inject({
      method: "POST", url: url.replace(bookingId, "invalid"), payload: { text: "Hello!" }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_BOOKING_ID");
    expect(queries.findBooking).not.toHaveBeenCalled();
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it.each([outsiderId, providerProfileId])("prevents non-participant %s from saving", async userId => {
    authenticatedUserId = userId;
    const response = await app.inject({ method: "POST", url, payload: { text: "Hello!" } });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("CHAT_ACCESS_DENIED");
    expect(queries.findBooking).toHaveBeenCalledWith(expect.objectContaining({ where: { id: bookingId } }));
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it("denies a missing booking without saving", async () => {
    queries.findBooking.mockResolvedValue(null);
    const response = await app.inject({ method: "POST", url, payload: { text: "Hello!" } });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("CHAT_ACCESS_DENIED");
    expect(queries.createMessage).not.toHaveBeenCalled();
  });

  it.each(["findBooking", "createMessage"] as const)("handles a failed %s without leaking details", async operation => {
    queries[operation].mockRejectedValue(new Error("Private database details"));
    const response = await app.inject({ method: "POST", url, payload: { text: "Hello!" } });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Unable to send message" }
    });
    if (operation === "findBooking") expect(queries.createMessage).not.toHaveBeenCalled();
  });

});
