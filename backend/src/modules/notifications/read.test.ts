import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";
import { markNotificationAsRead } from "./service.ts";

const queries = vi.hoisted(() => ({
  findUser: vi.fn(), transaction: vi.fn(), updateUnread: vi.fn(), findNotification: vi.fn()
}));

vi.mock("../../lib/db.ts", () => ({
  db: { user: { findUnique: queries.findUser }, $transaction: queries.transaction }
}));

const userId = "11111111-1111-4111-8111-111111111111";
const otherUserId = "22222222-2222-4222-8222-222222222222";
const notificationId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const notification = {
  id: notificationId, userId, type: "booking_accepted", payload: {},
  createdAt: new Date("2026-10-15T10:00:00Z"), readAt: new Date("2026-10-15T11:00:00Z")
};
const url = `/api/v1/notifications/${notificationId}/read`;

describe("marking notifications as read", () => {
  let app: FastifyInstance;
  let token: string;

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", "notification-read-tests-only-not-for-production");
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    queries.findUser.mockImplementation(async ({ where }) => ({ id: where.id, status: "active" }));
    queries.transaction.mockImplementation(async work => work({
      notification: { updateMany: queries.updateUnread, findFirst: queries.findNotification }
    }));
    queries.updateUnread.mockResolvedValue({ count: 1 });
    queries.findNotification.mockResolvedValue(notification);
    token = await createAccessToken(userId);
    app = await buildApp();
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  function patch(accessToken = token) {
    return app.inject({ method: "PATCH", url, headers: { authorization: `Bearer ${accessToken}` } });
  }

  it("returns the saved record and scopes both the update and lookup to its owner", async () => {
    const response = await patch();
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.json()).toEqual({ notification: {
      ...notification, readAt: notification.readAt.toISOString(), createdAt: notification.createdAt.toISOString()
    } });
    expect(queries.updateUnread).toHaveBeenCalledWith({
      where: { id: notificationId, userId, readAt: null }, data: { readAt: expect.any(Date) }
    });
    expect(queries.findNotification).toHaveBeenCalledWith({ where: { id: notificationId, userId } });
  });

  it("returns the original read time on repeated requests that update no rows", async () => {
    queries.updateUnread.mockResolvedValue({ count: 0 });
    const first = await patch();
    const second = await patch();
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(first.json().notification.readAt).toBe(notification.readAt.toISOString());
    expect(second.json()).toEqual(first.json());
    for (const [query] of queries.updateUnread.mock.calls) {
      expect(query.where.readAt).toBeNull();
    }
  });

  it("does not expose or update another user's notification, even with a forged header", async () => {
    queries.updateUnread.mockResolvedValue({ count: 0 });
    queries.findNotification.mockResolvedValue(null);
    const otherToken = await createAccessToken(otherUserId);
    const response = await app.inject({
      method: "PATCH", url, headers: { authorization: `Bearer ${otherToken}`, "x-user-id": userId }
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: "NOTIFICATION_NOT_FOUND", message: "Notification not found" } });
    expect(queries.updateUnread).toHaveBeenCalledWith({
      where: { id: notificationId, userId: otherUserId, readAt: null }, data: { readAt: expect.any(Date) }
    });
    expect(queries.findNotification).toHaveBeenCalledWith({ where: { id: notificationId, userId: otherUserId } });
  });

  it("returns the same 404 for a missing notification", async () => {
    queries.updateUnread.mockResolvedValue({ count: 0 });
    queries.findNotification.mockResolvedValue(null);
    const response = await patch();
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe("NOTIFICATION_NOT_FOUND");
  });

  it.each([undefined, "Bearer broken"])("blocks unauthenticated writes: %s", async authorization => {
    const response = await app.inject({
      method: "PATCH", url, headers: { "x-user-id": userId, ...(authorization ? { authorization } : {}) }
    });
    expect(response.statusCode).toBe(401);
    expect(response.headers["www-authenticate"]).toBe("Bearer");
    expect(queries.transaction).not.toHaveBeenCalled();
  });

  it("blocks a banned account before attempting a write", async () => {
    queries.findUser.mockResolvedValue({ id: userId, status: "banned" });
    expect((await patch()).statusCode).toBe(403);
    expect(queries.transaction).not.toHaveBeenCalled();
  });

  it("rejects a malformed ID before opening a transaction", async () => {
    const response = await app.inject({
      method: "PATCH", url: "/api/v1/notifications/not-a-uuid/read", headers: { authorization: `Bearer ${token}` }
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_NOTIFICATION_ID");
    expect(queries.transaction).not.toHaveBeenCalled();
  });

  it.each(["updateUnread", "findNotification"] as const)("returns a generic 500 when %s fails", async query => {
    queries[query].mockRejectedValue(new Error("private database details"));
    const response = await patch();
    expect(response.statusCode).toBe(500);
    expect(response.json().error.code).toBe("INTERNAL_ERROR");
    expect(response.body).not.toContain("private database details");
  });

  it("rejects a missing service user ID instead of omitting the ownership filter", async () => {
    await expect(markNotificationAsRead(undefined as unknown as string, notificationId))
      .rejects.toMatchObject({ code: "INVALID_USER_ID" });
    expect(queries.transaction).not.toHaveBeenCalled();
  });
});
