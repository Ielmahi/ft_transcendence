import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";
import { withActorNames } from "./actors.ts";
import { markAllNotificationsAsRead } from "./service.ts";

const q = vi.hoisted(() => ({ user: vi.fn(), actors: vi.fn(), list: vi.fn(), count: vi.fn(), update: vi.fn(), cursor: vi.fn() }));
vi.mock("../../lib/db.ts", () => ({ db: {
  user: { findUnique: q.user, findMany: q.actors },
  notification: { findMany: q.list, count: q.count, updateMany: q.update, findFirst: q.cursor }
} }));
const userId = "11111111-1111-4111-8111-111111111111";
const actorId = "22222222-2222-4222-8222-222222222222";
const notification = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", userId, type: "friend_request",
  payload: { actorId }, readAt: null, createdAt: new Date("2026-10-19T10:00:00Z") };

describe("notification unread totals, read-all and actor names", () => {
  let app: FastifyInstance;
  let headers: { authorization: string };
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", "notification-api-additions-test-secret-only");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    q.user.mockResolvedValue({ id: userId, status: "active" });
    q.actors.mockResolvedValue([{ id: actorId, fullName: "Imane" }]);
    q.list.mockResolvedValue([notification]);
    q.count.mockResolvedValue(42);
    q.update.mockResolvedValue({ count: 42 });
    headers = { authorization: `Bearer ${await createAccessToken(userId)}` };
    app = await buildApp();
    await app.ready();
  });
  afterEach(async () => { await app.close(); vi.unstubAllEnvs(); });

  it("returns all-user unreadTotal, not just the current page, and resolves actorName", async () => {
    const response = await app.inject({ url: "/api/v1/notifications?limit=1", headers });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ unreadTotal: 42, notifications: [{ payload: { actorId, actorName: "Imane" } }] });
    expect(q.count).toHaveBeenCalledWith({ where: { userId, readAt: null } });
  });

  it("supports unread=true while keeping unreadTotal independent of pagination", async () => {
    expect((await app.inject({ url: "/api/v1/notifications?unread=true&limit=1", headers })).statusCode).toBe(200);
    expect(q.list).toHaveBeenCalledWith(expect.objectContaining({ where: { userId, readAt: null }, take: 2 }));
    expect((await app.inject({ url: "/api/v1/notifications?unread=false", headers })).statusCode).toBe(200);
    expect(q.list).toHaveBeenLastCalledWith(expect.objectContaining({ where: { userId } }));
  });

  it("rejects an invalid unread filter", async () => {
    expect((await app.inject({ url: "/api/v1/notifications?unread=yes", headers })).statusCode).toBe(400);
    expect(q.list).not.toHaveBeenCalled();
  });

  it("read-all updates only this user's unread rows, preserving existing read times", async () => {
    for (let call = 0; call < 2; call++) {
      const response = await app.inject({ method: "POST", url: "/api/v1/notifications/read-all", headers: { ...headers, "x-user-id": actorId } });
      expect(response.statusCode).toBe(204);
      expect(response.body).toBe("");
    }
    expect(q.update).toHaveBeenCalledTimes(2);
    expect(q.update).toHaveBeenLastCalledWith({ where: { userId, readAt: null }, data: { readAt: expect.any(Date) } });
  });

  it("read-all requires a verified token", async () => {
    expect((await app.inject({ method: "POST", url: "/api/v1/notifications/read-all", headers: { "x-user-id": userId } })).statusCode).toBe(401);
    expect(q.update).not.toHaveBeenCalled();
  });

  it("read-all refuses missing user IDs at the service boundary", async () => {
    await expect(markAllNotificationsAsRead(undefined as unknown as string)).rejects.toMatchObject({ code: "INVALID_USER_ID" });
    expect(q.update).not.toHaveBeenCalled();
  });

  it("resolves legacy customerId, batches actors, and leaves saved names alone", async () => {
    const saved = { ...notification, payload: { actorId, actorName: "Saved name" } };
    const result = await withActorNames([notification, { ...notification, payload: { customerId: actorId } }, saved]);
    expect(q.actors).toHaveBeenCalledExactlyOnceWith({ where: { id: { in: [actorId] } }, select: { id: true, fullName: true } });
    expect(result.map(item => item.payload)).toEqual([
      { actorId, actorName: "Imane" }, { customerId: actorId, actorName: "Imane" }, saved.payload
    ]);
  });

  it("uses null when the actor account was deleted, without mutating the stored record", async () => {
    q.actors.mockResolvedValue([]);
    expect((await withActorNames([notification]))[0]?.payload).toEqual({ actorId, actorName: null });
    expect(notification.payload).toEqual({ actorId });
  });

  it("keeps database failure details out of read-all responses", async () => {
    q.update.mockRejectedValue(new Error("private details"));
    const response = await app.inject({ method: "POST", url: "/api/v1/notifications/read-all", headers });
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain("private details");
  });
});
