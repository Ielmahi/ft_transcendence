import type { FastifyInstance } from "fastify";
import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.ts";
import { createAccessToken } from "../../lib/auth/tokens.ts";

// Keep the real app, token verifier, routes and service; simulate only the DB.
const queries = vi.hoisted(() => ({
  findUser: vi.fn(), findCursor: vi.fn(), findNotifications: vi.fn(), countUnread: vi.fn()
}));
vi.mock("../../lib/db.ts", () => ({
  db: {
    user: { findUnique: queries.findUser },
    notification: { findFirst: queries.findCursor, findMany: queries.findNotifications, count: queries.countUnread }
  }
}));

const userId = "11111111-1111-4111-8111-111111111111";
const otherUserId = "22222222-2222-4222-8222-222222222222";
const notification = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", userId,
  type: "booking_accepted", payload: { bookingId: "33333333-3333-4333-8333-333333333333" },
  readAt: null, createdAt: new Date("2026-10-15T10:00:00Z")
};
const url = "/api/v1/notifications";
const secret = "notifications-tests-only-not-for-production";

describe("authenticated notifications endpoint", () => {
  let app: FastifyInstance;
  let token: string;

  function get(query = "", accessToken = token, extraHeaders: Record<string, string> = {}) {
    return app.inject({ url: url + query, headers: { authorization: `Bearer ${accessToken}`, ...extraHeaders } });
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_ACCESS_SECRET", secret);
    vi.stubEnv("ACCESS_TOKEN_TTL", "15m");
    vi.stubEnv("LOG_LEVEL", "silent");
    queries.findUser.mockImplementation(async ({ where }) => ({ id: where.id, status: "active" }));
    queries.findNotifications.mockResolvedValue([notification]);
    queries.countUnread.mockResolvedValue(7);
    queries.findCursor.mockResolvedValue({ id: notification.id });
    token = await createAccessToken(userId);
    app = await buildApp();
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it("returns saved notifications for the verified user at the registered URL", async () => {
    const response = await get();
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.json()).toEqual({
      notifications: [{ ...notification, createdAt: notification.createdAt.toISOString() }], nextCursor: null, unreadTotal: 7
    });
    expect(queries.findUser).toHaveBeenCalledWith({ where: { id: userId }, select: { id: true, status: true } });
    expect(queries.findNotifications).toHaveBeenCalledWith({
      where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 51
    });
  });

  it("supports an empty list and the trailing-slash URL", async () => {
    queries.findNotifications.mockResolvedValue([]);
    const response = await get("/");
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ notifications: [], nextCursor: null, unreadTotal: 7 });
  });

  it("accepts limit and cursor, excludes the cursor, and returns the next page marker", async () => {
    const older = { ...notification, id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" };
    const oldest = { ...notification, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" };
    queries.findNotifications.mockResolvedValue([older, oldest]);
    const response = await get(`?limit=1&cursor=${notification.id}`);
    expect(response.statusCode).toBe(200);
    expect(response.json().notifications).toHaveLength(1);
    expect(response.json().nextCursor).toBe(older.id);
    expect(queries.findCursor).toHaveBeenCalledWith({ where: { id: notification.id, userId }, select: { id: true } });
    expect(queries.findNotifications).toHaveBeenCalledWith({
      where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 2, cursor: { id: notification.id }, skip: 1
    });
  });

  it("ignores a forged identity header and never shares identity between requests", async () => {
    expect((await get("", token, { "x-user-id": otherUserId })).statusCode).toBe(200);
    const otherToken = await createAccessToken(otherUserId);
    queries.findNotifications.mockResolvedValueOnce([]);
    const otherResponse = await get("", otherToken);
    expect(otherResponse.statusCode).toBe(200);
    expect(otherResponse.json().notifications).toEqual([]);
    expect(queries.findNotifications).toHaveBeenNthCalledWith(1, expect.objectContaining({ where: { userId } }));
    expect(queries.findNotifications).toHaveBeenNthCalledWith(2, expect.objectContaining({ where: { userId: otherUserId } }));
    expect((await app.inject({ url, headers: { "x-user-id": userId } })).statusCode).toBe(401);
    expect(queries.findNotifications).toHaveBeenCalledTimes(2);
  });

  it.each([undefined, "Basic abc", "Bearer", "Bearer broken"])("rejects missing or malformed authorization: %s", async authorization => {
    const response = await app.inject({ url, headers: authorization ? { authorization } : {} });
    expect(response.statusCode).toBe(401);
    expect(response.headers["www-authenticate"]).toBe("Bearer");
    expect(queries.findUser).not.toHaveBeenCalled();
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each([
    { label: "expired", expiry: "-1s" },
    { label: "wrong signature", key: "wrong-signing-secret-for-notifications-tests" },
    { label: "refresh token", type: "refresh" },
    { label: "invalid subject", subject: "not-a-uuid" },
    { label: "missing expiry", noExpiry: true }
  ])("rejects an invalid token: $label", async options => {
    let jwt = new SignJWT({ tokenType: options.type ?? "access" })
      .setProtectedHeader({ alg: "HS256" }).setSubject(options.subject ?? userId);
    if (!options.noExpiry) jwt = jwt.setExpirationTime(options.expiry ?? "5m");
    const invalidToken = await jwt.sign(new TextEncoder().encode(options.key ?? secret));
    expect((await get("", invalidToken)).statusCode).toBe(401);
    expect(queries.findUser).not.toHaveBeenCalled();
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each([
    { label: "deleted", account: null, status: 401 },
    { label: "banned", account: { id: userId, status: "banned" }, status: 403 }
  ])("blocks a $label account", async ({ account, status }) => {
    queries.findUser.mockResolvedValue(account);
    expect((await get()).statusCode).toBe(status);
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each([
    "limit=0", "limit=101", "limit=-1", "limit=1.5", "limit=abc", "limit=", "limit=1&limit=2",
    "cursor=bad", "cursor=", `userId=${otherUserId}`
  ])("rejects invalid or unsupported query parameters: %s", async query => {
    const response = await get(`?${query}`);
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_NOTIFICATION_REQUEST");
    expect(queries.findCursor).not.toHaveBeenCalled();
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each([1, 100])("accepts the boundary limit %s", async limit => {
    expect((await get(`?limit=${limit}`)).statusCode).toBe(200);
    expect(queries.findNotifications).toHaveBeenCalledWith(expect.objectContaining({ take: limit + 1 }));
  });

  it("rejects missing or other users' cursors without revealing whether they exist", async () => {
    queries.findCursor.mockResolvedValue(null);
    const response = await get(`?cursor=${notification.id}`);
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_NOTIFICATION_CURSOR");
    expect(queries.findCursor).toHaveBeenCalledWith({ where: { id: notification.id, userId }, select: { id: true } });
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each(["findUser", "findCursor", "findNotifications"] as const)("returns a generic 500 when %s fails", async query => {
    queries[query].mockRejectedValue(new Error("private database credentials"));
    const response = await get(query === "findCursor" ? `?cursor=${notification.id}` : "");
    expect(response.statusCode).toBe(500);
    expect(response.json().error.code).toBe("INTERNAL_ERROR");
    expect(response.body).not.toContain("private database credentials");
  });

  it("does not apply notification authentication to other modules", async () => {
    for (const publicUrl of ["/api/v1/ping", "/api/v1/auth/ping", "/api/v1/chat/ping"]) {
      expect((await app.inject({ url: publicUrl })).statusCode).toBe(200);
    }
    expect(queries.findUser).not.toHaveBeenCalled();
  });
});
