import { once } from "node:events";
import type { FastifyInstance } from "fastify";
import WebSocket from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";
import { ReviewService } from "../reviews/service.ts";
import { db } from "../../lib/db.ts";

const q = vi.hoisted(() => ({
  user: vi.fn(), actors: vi.fn(), transaction: vi.fn(), friendship: vi.fn(),
  deleteFriendship: vi.fn(), createNotification: vi.fn(), findNotifications: vi.fn(),
  deleteNotifications: vi.fn(), booking: vi.fn(), review: vi.fn(), aggregate: vi.fn(), provider: vi.fn()
}));
vi.mock("../../lib/db.ts", () => ({ db: {
  user: { findUnique: q.user, findMany: q.actors },
  booking: { findUnique: q.booking }, $transaction: q.transaction
} }));

const actor = "11111111-1111-4111-8111-111111111111";
const recipient = "22222222-2222-4222-8222-222222222222";
const outsider = "33333333-3333-4333-8333-333333333333";
const friendshipId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const bookingId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const notificationId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const reviewId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const tx = {
  friendship: { findUnique: q.friendship, deleteMany: q.deleteFriendship },
  notification: { create: q.createNotification, findMany: q.findNotifications, deleteMany: q.deleteNotifications },
  review: { create: q.review, aggregate: q.aggregate }, providerProfile: { update: q.provider }
};

describe("review and friendship notification lifecycle", () => {
  let app: FastifyInstance;
  let address: string;
  let sockets: WebSocket[];

  async function connect(userId = recipient) {
    const token = await createAccessToken(userId);
    const socket = new WebSocket(address + "/ws/notifications", ["notifications", `auth.${token}`]);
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
  async function request(method: "POST" | "DELETE", url: string, userId = actor, payload?: object) {
    return app.inject({ method, url, payload, headers: { authorization: `Bearer ${await createAccessToken(userId)}` } });
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", "lifecycle-tests-only-secret-not-production");
    vi.stubEnv("LOG_LEVEL", "silent");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    sockets = [];
    q.user.mockImplementation(async ({ where }) => ({ id: where.id, status: "active", role: "customer" }));
    q.actors.mockResolvedValue([{ id: actor, fullName: "Boxee" }]);
    q.transaction.mockImplementation(async work => work(tx));
    q.friendship.mockResolvedValue({ id: friendshipId, requesterId: actor, addresseeId: recipient, status: "pending" });
    q.deleteFriendship.mockResolvedValue({ count: 1 });
    q.findNotifications.mockResolvedValue([{ id: notificationId, userId: recipient }]);
    q.deleteNotifications.mockResolvedValue({ count: 1 });
    q.createNotification.mockImplementation(async ({ data }) => ({
      id: notificationId, ...data, readAt: null, createdAt: new Date("2026-10-19T10:00:00Z")
    }));
    q.booking.mockResolvedValue({ id: bookingId, customerId: actor, providerId: "provider-profile", status: "completed",
      review: null, provider: { userId: recipient }, customer: { fullName: "Boxee" } });
    q.review.mockResolvedValue({ id: reviewId, bookingId, rating: 5 });
    q.aggregate.mockResolvedValue({ _avg: { rating: 5 }, _count: { rating: 1 } });
    app = await buildApp();
    address = (await app.listen({ host: "127.0.0.1", port: 0 })).replace("http:", "ws:");
  });
  afterEach(async () => {
    for (const socket of sockets) socket.terminate();
    await app.close();
    vi.unstubAllEnvs();
  });

  it("saves friend_removed and sends it to the other user only after commit", async () => {
    const target = await connect();
    const own = await connect(actor);
    const other = await connect(outsider);
    let commit!: () => void;
    let started!: () => void;
    const waiting = new Promise<void>(resolve => { started = resolve; });
    q.transaction.mockImplementationOnce(async work => {
      const result = await work(tx);
      started();
      await new Promise<void>(resolve => { commit = resolve; });
      return result;
    });
    const response = request("DELETE", `/api/v1/friends/${recipient}`);
    await waiting;
    await flush(target.socket);
    expect(target.events).toEqual([]);
    commit();
    expect((await response).statusCode).toBe(204);
    for (const client of [target, own, other]) await flush(client.socket);
    expect(target.events).toMatchObject([{ type: "notification.created", notification: {
      userId: recipient, type: "friend_removed", payload: { actorId: actor, actorName: "Boxee" }
    } }]);
    expect(own.events).toEqual([]);
    expect(other.events).toEqual([]);
    expect(q.deleteFriendship).toHaveBeenCalledWith({ where: {
      status: "accepted", OR: [{ requesterId: actor, addresseeId: recipient }, { requesterId: recipient, addresseeId: actor }]
    } });
  });

  it("does not create a removal notification when the users are not friends", async () => {
    q.deleteFriendship.mockResolvedValue({ count: 0 });
    expect((await request("DELETE", `/api/v1/friends/${recipient}`)).statusCode).toBe(404);
    expect(q.createNotification).not.toHaveBeenCalled();
  });

  it("cancelling removes only the matching friend_request and emits deletion to all recipient tabs", async () => {
    const first = await connect();
    const second = await connect();
    const other = await connect(outsider);
    expect((await request("DELETE", `/api/v1/friends/requests/${friendshipId}`)).statusCode).toBe(204);
    for (const client of [first, second, other]) await flush(client.socket);
    const event = { type: "notification.deleted", notificationId };
    expect(first.events).toEqual([event]);
    expect(second.events).toEqual([event]);
    expect(other.events).toEqual([]);
    expect(q.deleteNotifications).toHaveBeenCalledWith({ where: {
      userId: recipient, type: "friend_request", payload: { path: ["friendshipId"], equals: friendshipId }
    } });
    expect(q.createNotification).not.toHaveBeenCalled();
  });

  it("declining is silent and does not delete or create notifications", async () => {
    const target = await connect(actor);
    expect((await request("DELETE", `/api/v1/friends/requests/${friendshipId}`, recipient)).statusCode).toBe(204);
    await flush(target.socket);
    expect(target.events).toEqual([]);
    expect(q.findNotifications).not.toHaveBeenCalled();
    expect(q.deleteNotifications).not.toHaveBeenCalled();
    expect(q.createNotification).not.toHaveBeenCalled();
  });

  it("an unrelated user cannot delete a request or its notification", async () => {
    q.deleteFriendship.mockResolvedValue({ count: 0 });
    expect((await request("DELETE", `/api/v1/friends/requests/${friendshipId}`, outsider)).statusCode).toBe(404);
    expect(q.deleteFriendship).toHaveBeenCalledWith({ where: {
      id: friendshipId, status: "pending", OR: [{ requesterId: outsider }, { addresseeId: outsider }]
    } });
    expect(q.deleteNotifications).not.toHaveBeenCalled();
  });

  it.each(["remove", "cancel", "review"])("does not broadcast a failed %s transaction", async action => {
    const target = await connect();
    q.transaction.mockImplementationOnce(async work => { await work(tx); throw new Error("Commit failed"); });
    const response = action === "review"
      ? await request("POST", `/api/v1/bookings/${bookingId}/review`, actor, { rating: 5 })
      : await request("DELETE", action === "remove" ? `/api/v1/friends/${recipient}` : `/api/v1/friends/requests/${friendshipId}`);
    expect(response.statusCode).toBe(500);
    await flush(target.socket);
    expect(target.events).toEqual([]);
  });

  it("saves review_received with the review/rating update and delivers it to the provider", async () => {
    const target = await connect();
    const own = await connect(actor);
    const response = await request("POST", `/api/v1/bookings/${bookingId}/review`, actor, { rating: 5, comment: "Great" });
    expect(response.statusCode).toBe(201);
    expect(response.json().id).toBe(reviewId);
    await flush(target.socket);
    await flush(own.socket);
    expect(target.events).toMatchObject([{ type: "notification.created", notification: {
      userId: recipient, type: "review_received", payload: { bookingId, reviewId, rating: 5, actorId: actor, actorName: "Boxee" }
    } }]);
    expect(own.events).toEqual([]);
    expect(q.provider).toHaveBeenCalled();
    expect(q.transaction).toHaveBeenCalledTimes(1);
  });

  it("does not let a spoofed x-user-id create a review or a notification", async () => {
    const response = await app.inject({ method: "POST", url: `/api/v1/bookings/${bookingId}/review`,
      headers: { "x-user-id": actor }, payload: { rating: 5 } });
    expect(response.statusCode).toBe(401);
    expect(q.transaction).not.toHaveBeenCalled();
  });

  it("does not notify for a review submitted by someone other than the customer", async () => {
    expect((await request("POST", `/api/v1/bookings/${bookingId}/review`, outsider, { rating: 5 })).statusCode).toBe(403);
    expect(q.transaction).not.toHaveBeenCalled();
  });

  it("keeps a saved review successful if live delivery fails", async () => {
    const publish = vi.fn().mockRejectedValue(new Error("Socket unavailable"));
    const log = vi.fn();
    const service = new ReviewService(db, publish, log);
    await expect(service.createReview({ bookingId, userId: actor, rating: 5 })).resolves.toMatchObject({ id: reviewId });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("cannot save a review without its notification", async () => {
    const target = await connect();
    q.createNotification.mockRejectedValue(new Error("Notification insert failed"));
    expect((await request("POST", `/api/v1/bookings/${bookingId}/review`, actor, { rating: 5 })).statusCode).toBe(500);
    await flush(target.socket);
    expect(target.events).toEqual([]);
  });
});
