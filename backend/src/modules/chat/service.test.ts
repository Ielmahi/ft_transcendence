import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMessageHistory } from "./service.ts";

// Simulate database responses while keeping the real access-check logic.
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

const bookingId = "11111111-1111-4111-8111-111111111111";
const customerId = "22222222-2222-4222-8222-222222222222";
const cleanerUserId = "33333333-3333-4333-8333-333333333333";
const providerProfileId = "44444444-4444-4444-8444-444444444444";
const outsiderId = "55555555-5555-4555-8555-555555555555";

const messages = [
  {
    id: "66666666-6666-4666-8666-666666666666",
    bookingId,
    senderId: customerId,
    body: "Hello!",
    createdAt: new Date("2026-10-02T10:00:00Z"),
    readAt: null
  },
  {
    id: "77777777-7777-4777-8777-777777777777",
    bookingId,
    senderId: cleanerUserId,
    body: "What time should I arrive?",
    createdAt: new Date("2026-10-02T10:01:00Z"),
    readAt: null
  }
];

describe("chat message history", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    queries.findBooking.mockResolvedValue({
      id: bookingId,
      customerId,
      providerId: providerProfileId,
      provider: { userId: cleanerUserId }
    });
    queries.findCursorMessage.mockResolvedValue({ id: messages[0]!.id });
    // Prisma returns newest first; the service reverses each display batch.
    queries.findMessages.mockResolvedValue([...messages].reverse());
  });

  it.each([
    { role: "customer", userId: customerId },
    { role: "cleaner", userId: cleanerUserId }
  ])("returns the saved history to the booking's $role", async ({ userId }) => {
    const history = await getMessageHistory(bookingId, userId);

    expect(history).toEqual({ messages, nextCursor: null });
    // Permission and message queries must both refer to the requested booking.
    expect(queries.findBooking).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: bookingId } })
    );
    expect(queries.findMessages).toHaveBeenCalledWith(
      expect.objectContaining({ where: { bookingId } })
    );
    expect(queries.findCursorMessage).not.toHaveBeenCalled();
  });

  it("rejects an outsider before querying private messages", async () => {
    await expect(getMessageHistory(bookingId, outsiderId, { cursor: messages[0]!.id }))
      .rejects.toThrow("You cannot read messages from this booking");

    expect(queries.findCursorMessage).not.toHaveBeenCalled();
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("does not treat a provider profile ID as the cleaner's user ID", async () => {
    await expect(getMessageHistory(bookingId, providerProfileId))
      .rejects.toThrow("You cannot read messages from this booking");

    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("rejects a missing booking before querying messages", async () => {
    queries.findBooking.mockResolvedValue(null);

    await expect(getMessageHistory(bookingId, customerId))
      .rejects.toThrow("You cannot read messages from this booking");

    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("returns an empty page when an accessible booking has no messages", async () => {
    queries.findMessages.mockResolvedValue([]);

    await expect(getMessageHistory(bookingId, customerId)).resolves.toEqual({
      messages: [],
      nextCursor: null
    });
  });

  it("requests the latest 50 messages plus one extra row by default", async () => {
    await getMessageHistory(bookingId, customerId);

    expect(queries.findMessages).toHaveBeenCalledWith({
      where: { bookingId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 51
    });
  });

  it("returns a cursor at the oldest displayed message when older rows exist", async () => {
    const olderMessage = {
      ...messages[0]!,
      id: "88888888-8888-4888-8888-888888888888",
      createdAt: new Date("2026-10-02T09:59:00Z")
    };
    const rows = [messages[1]!, messages[0]!, olderMessage];
    queries.findMessages.mockResolvedValue(rows);

    await expect(getMessageHistory(bookingId, customerId, { limit: 2 }))
      .resolves.toEqual({ messages, nextCursor: messages[0]!.id });

    expect(queries.findMessages).toHaveBeenCalledWith(
      expect.objectContaining({ take: 3 })
    );
    // Reversing the page must not mutate the database result array.
    expect(rows).toEqual([messages[1], messages[0], olderMessage]);
  });

  it("loads older messages after a booking-scoped cursor without repeating it", async () => {
    const cursor = messages[1]!.id;
    queries.findCursorMessage.mockResolvedValue({ id: cursor });
    queries.findMessages.mockResolvedValue([messages[0]!]);

    await expect(getMessageHistory(bookingId, customerId, { limit: 2, cursor }))
      .resolves.toEqual({ messages: [messages[0]], nextCursor: null });

    expect(queries.findCursorMessage).toHaveBeenCalledWith({
      where: { id: cursor, bookingId },
      select: { id: true }
    });
    expect(queries.findMessages).toHaveBeenCalledWith({
      where: { bookingId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 3,
      cursor: { id: cursor },
      skip: 1
    });
  });

  it("uses IDs to order messages sharing the same creation time", async () => {
    const tiedMessages = messages.map(message => ({
      ...message,
      createdAt: new Date("2026-10-02T10:00:00Z")
    }));
    queries.findMessages.mockResolvedValue([...tiedMessages].reverse());

    await expect(getMessageHistory(bookingId, customerId, { limit: 1 }))
      .resolves.toEqual({
        messages: [tiedMessages[1]],
        nextCursor: tiedMessages[1]!.id
      });
    expect(queries.findMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }]
      })
    );
  });

  it("allows a limit of 100 messages", async () => {
    await getMessageHistory(bookingId, customerId, { limit: 100 });

    expect(queries.findMessages).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101 })
    );
  });

  it.each([0, -1, 101, 1.5, NaN, Infinity])("rejects invalid limit %s", async limit => {
    await expect(getMessageHistory(bookingId, customerId, { limit }))
      .rejects.toThrow("Message history limit must be an integer between 1 and 100");

    expect(queries.findCursorMessage).not.toHaveBeenCalled();
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it.each(["", "not-a-uuid"])("rejects malformed cursor '%s'", async cursor => {
    await expect(getMessageHistory(bookingId, customerId, { cursor }))
      .rejects.toThrow("Invalid message history cursor");

    expect(queries.findCursorMessage).not.toHaveBeenCalled();
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it.each(["missing", "from another booking"])("rejects a cursor %s", async () => {
    queries.findCursorMessage.mockResolvedValue(null);

    await expect(getMessageHistory(bookingId, customerId, { cursor: messages[0]!.id }))
      .rejects.toThrow("Invalid message history cursor");

    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("reports a cursor lookup failure without reading the history", async () => {
    const error = new Error("Cursor lookup failed");
    queries.findCursorMessage.mockRejectedValue(error);

    await expect(getMessageHistory(bookingId, customerId, { cursor: messages[0]!.id }))
      .rejects.toBe(error);

    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("stops if the booking access lookup fails", async () => {
    const error = new Error("Booking lookup failed");
    queries.findBooking.mockRejectedValue(error);

    await expect(getMessageHistory(bookingId, customerId)).rejects.toBe(error);
    expect(queries.findMessages).not.toHaveBeenCalled();
  });

  it("reports a message query failure instead of returning empty history", async () => {
    const error = new Error("Message query failed");
    queries.findMessages.mockRejectedValue(error);

    await expect(getMessageHistory(bookingId, customerId)).rejects.toBe(error);
  });
});
