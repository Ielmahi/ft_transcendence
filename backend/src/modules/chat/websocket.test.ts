import Fastify, { type FastifyInstance } from "fastify";
import websocket from "@fastify/websocket";
import { once } from "node:events";
import WebSocket from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatWebsocketRoutes } from "./websocket.ts";
import { createChatRooms, type ChatRooms } from "./rooms.ts";
import { createPresence, type Presence } from "../../lib/ws/presence.ts";

const queries = vi.hoisted(() => ({ findBooking: vi.fn() }));

vi.mock("../../lib/db.ts", () => ({
  db: { booking: { findUnique: queries.findBooking } }
}));

describe("booking chat WebSocket access", () => {
  let app: FastifyInstance;
  let authenticatedUserId: string | null;
  let expiresAt: number;
  let sockets: WebSocket[];
  let rooms: ChatRooms;
  let presence: Presence;
  const bookingId = "11111111-1111-4111-8111-111111111111";
  const customerId = "22222222-2222-4222-8222-222222222222";
  const cleanerId = "33333333-3333-4333-8333-333333333333";
  const providerProfileId = "44444444-4444-4444-8444-444444444444";
  const outsiderId = "55555555-5555-4555-8555-555555555555";
  const path = `/ws/chat/bookings/${bookingId}`;

  beforeEach(async () => {
    vi.resetAllMocks();
    authenticatedUserId = customerId;
    expiresAt = Date.now() + 15 * 60 * 1000;
    sockets = [];
    rooms = createChatRooms();
    presence = createPresence();
    queries.findBooking.mockResolvedValue({
      customerId, providerId: providerProfileId, provider: { userId: cleanerId }
    });

    app = Fastify();
    app.decorateRequest("user", null as any);
    // Only this server-side test hook supplies the authenticated identity.
    app.addHook("onRequest", async request => {
      request.setDecorator("user", authenticatedUserId ? { id: authenticatedUserId, expiresAt } : null);
    });
    await app.register(websocket);
    await app.register(chatWebsocketRoutes, { prefix: "/ws/chat", rooms, presence });
    await app.ready();
  });

  afterEach(async () => {
    for (const socket of sockets) socket.terminate();
    await app.close();
    presence.close();
  });

  it.each([customerId, cleanerId])("allows participant %s and confirms the booking", async userId => {
    authenticatedUserId = userId;
    let resolveConnected!: (data: string) => void;
    const connected = new Promise<string>(resolve => { resolveConnected = resolve; });
    const socket = await app.injectWS(path, {}, {
      // Attach before opening so the first server message cannot be missed.
      onInit: client => client.once("message", data => resolveConnected(data.toString()))
    });
    sockets.push(socket);

    expect(socket.readyState).toBe(socket.OPEN);
    expect(JSON.parse(await connected)).toEqual({ type: "chat.connected", bookingId });
    expect(queries.findBooking).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ where: { id: bookingId } })
    );
    expect(app.websocketServer.clients.size).toBe(1);
    expect(rooms.getConnections(bookingId)).toHaveLength(1);
  });

  it("removes disconnected sockets while keeping the other participant connected", async () => {
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    const url = address.replace("http:", "ws:") + path;
    const first = new WebSocket(url);
    sockets.push(first);
    await once(first, "message");
    authenticatedUserId = cleanerId;
    const second = new WebSocket(url);
    sockets.push(second);
    await once(second, "message");
    const [firstServer, secondServer] = rooms.getConnections(bookingId);
    expect(rooms.getConnections(bookingId)).toHaveLength(2);

    const firstClosed = once(firstServer!, "close");
    first.close();
    await firstClosed;
    expect(rooms.getConnections(bookingId)).toEqual([secondServer]);

    const secondClosed = once(secondServer!, "close");
    second.close();
    await secondClosed;
    expect(rooms.getConnections(bookingId)).toEqual([]);
  });

  it("keeps connections for different bookings in separate groups", async () => {
    const otherBookingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    sockets.push(await app.injectWS(path));
    sockets.push(await app.injectWS(`/ws/chat/bookings/${otherBookingId}`));

    const firstGroup = rooms.getConnections(bookingId);
    const secondGroup = rooms.getConnections(otherBookingId);
    expect(firstGroup).toHaveLength(1);
    expect(secondGroup).toHaveLength(1);
    expect(firstGroup[0]).not.toBe(secondGroup[0]);
    expect(rooms.getConnections("unknown-booking")).toEqual([]);
  });

  it("uses one group for uppercase and lowercase versions of a booking UUID", async () => {
    const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    sockets.push(await app.injectWS(`/ws/chat/bookings/${id}`));
    sockets.push(await app.injectWS(`/ws/chat/bookings/${id.toUpperCase()}`));

    expect(rooms.getConnections(id)).toHaveLength(2);
    expect(rooms.getConnections(id.toUpperCase())).toEqual(rooms.getConnections(id));
  });

  it("keeps membership unique and protects it from changes to returned lists", async () => {
    sockets.push(await app.injectWS(path));
    const snapshot = rooms.getConnections(bookingId);
    rooms.addConnection(bookingId, snapshot[0]!, { id: customerId, expiresAt });
    snapshot.length = 0;

    expect(rooms.getConnections(bookingId)).toHaveLength(1);
    expect(createChatRooms().getConnections(bookingId)).toEqual([]);
  });

  it("denies unauthenticated upgrades even with user IDs supplied by the client", async () => {
    authenticatedUserId = null;
    await expect(app.injectWS(`${path}?userId=${customerId}`, {
      headers: { "x-user-id": customerId, authorization: `Bearer ${customerId}` }
    })).rejects.toThrow("Unexpected server response: 401");

    expect(queries.findBooking).not.toHaveBeenCalled();
    expect(app.websocketServer.clients.size).toBe(0);
    expect(rooms.getConnections(bookingId)).toEqual([]);
  });

  it("does not let an outsider impersonate a participant through headers or query", async () => {
    authenticatedUserId = outsiderId;
    await expect(app.injectWS(`${path}?userId=${customerId}`, {
      headers: { "x-user-id": customerId }
    })).rejects.toThrow("Unexpected server response: 403");

    expect(app.websocketServer.clients.size).toBe(0);
    expect(rooms.getConnections(bookingId)).toEqual([]);
  });

  it("does not accept the provider profile ID as the cleaner's user ID", async () => {
    authenticatedUserId = providerProfileId;
    await expect(app.injectWS(path)).rejects.toThrow("Unexpected server response: 403");

    expect(app.websocketServer.clients.size).toBe(0);
  });

  it("denies access to a missing booking before upgrading", async () => {
    queries.findBooking.mockResolvedValue(null);
    await expect(app.injectWS(path)).rejects.toThrow("Unexpected server response: 403");

    expect(app.websocketServer.clients.size).toBe(0);
  });

  it("rejects a malformed booking ID before querying the database", async () => {
    await expect(app.injectWS(path.replace(bookingId, "invalid")))
      .rejects.toThrow("Unexpected server response: 400");

    expect(queries.findBooking).not.toHaveBeenCalled();
    expect(app.websocketServer.clients.size).toBe(0);
  });

  it("rejects a token that expires during the booking lookup", async () => {
    queries.findBooking.mockImplementationOnce(async () => {
      vi.spyOn(Date, "now").mockReturnValue(expiresAt);
      return { customerId, provider: { userId: cleanerId } };
    });
    try {
      await expect(app.injectWS(path)).rejects.toThrow("Unexpected server response: 401");
      expect(rooms.getConnections(bookingId)).toEqual([]);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("rejects a failed access lookup without upgrading or leaking database details", async () => {
    queries.findBooking.mockRejectedValue(new Error("Private database details"));
    await expect(app.injectWS(path)).rejects.toThrow("Unexpected server response: 500");
    const response = await app.inject({ method: "GET", url: path });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Unable to connect to chat" }
    });
    expect(app.websocketServer.clients.size).toBe(0);
  });

  it("closes connections that try to send messages through the WebSocket", async () => {
    const socket = await app.injectWS(path);
    sockets.push(socket);
    const closed = once(socket, "close");

    socket.send(JSON.stringify({ text: "This must use the POST endpoint" }));
    const [code, reason] = await closed;

    expect(code).toBe(1008);
    expect(reason.toString()).toBe("Send messages using the HTTP endpoint");
  });
});
