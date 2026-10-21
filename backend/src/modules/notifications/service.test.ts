import { beforeEach, describe, expect, it, vi } from "vitest";
import { getNotifications, NotificationListError } from "./service.ts";

const queries = vi.hoisted(() => ({
  findCursor: vi.fn(),
  findNotifications: vi.fn(), countUnread: vi.fn()
}));

vi.mock("../../lib/db.ts", () => ({
  db: {
    notification: {
      findFirst: queries.findCursor,
      findMany: queries.findNotifications, count: queries.countUnread
    }
  }
}));

const userId = "11111111-1111-4111-8111-111111111111";
const otherUserId = "22222222-2222-4222-8222-222222222222";
const bookingId = "33333333-3333-4333-8333-333333333333";
const notifications = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    userId,
    type: "booking_accepted",
    payload: { bookingId },
    createdAt: new Date("2026-10-14T11:00:00Z"),
    readAt: null
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    userId,
    type: "booking_requested",
    payload: { bookingId },
    createdAt: new Date("2026-10-14T10:00:00Z"),
    readAt: new Date("2026-10-14T10:05:00Z")
  }
];

describe("notification list", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    queries.findCursor.mockResolvedValue({ id: notifications[0]!.id });
    queries.findNotifications.mockResolvedValue(notifications);
    queries.countUnread.mockResolvedValue(1);
  });

  it("returns notifications newest first, including payload and read status", async () => {
    await expect(getNotifications(userId)).resolves.toEqual({
      notifications, nextCursor: null, unreadTotal: 1
    });
    expect(queries.findNotifications).toHaveBeenCalledWith({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 51
    });
    expect(queries.findCursor).not.toHaveBeenCalled();
  });

  it("uses the supplied user's filter for every request", async () => {
    await getNotifications(userId);
    await getNotifications(otherUserId);

    expect(queries.findNotifications).toHaveBeenNthCalledWith(1,
      expect.objectContaining({ where: { userId } }));
    expect(queries.findNotifications).toHaveBeenNthCalledWith(2,
      expect.objectContaining({ where: { userId: otherUserId } }));
  });

  it("returns an empty page when the user has no notifications", async () => {
    queries.findNotifications.mockResolvedValue([]);

    await expect(getNotifications(userId)).resolves.toEqual({
      notifications: [], nextCursor: null, unreadTotal: 1
    });
  });

  it("returns the last displayed ID as the cursor when another page exists", async () => {
    const older = {
      ...notifications[1]!, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      createdAt: new Date("2026-10-14T09:00:00Z")
    };
    const rows = [...notifications, older];
    queries.findNotifications.mockResolvedValue(rows);

    await expect(getNotifications(userId, { limit: 2 })).resolves.toEqual({
      notifications, nextCursor: notifications[1]!.id, unreadTotal: 1
    });
    expect(queries.findNotifications).toHaveBeenCalledWith(
      expect.objectContaining({ take: 3 })
    );
    expect(rows).toEqual([...notifications, older]);
  });

  it("does not return a cursor when the page is exactly full without extra rows", async () => {
    await expect(getNotifications(userId, { limit: 2 })).resolves.toEqual({
      notifications, nextCursor: null, unreadTotal: 1
    });
  });

  it("continues after a user-owned cursor without repeating it", async () => {
    const cursor = notifications[0]!.id;
    queries.findNotifications.mockResolvedValue([notifications[1]!]);

    await expect(getNotifications(userId, { limit: 2, cursor })).resolves.toEqual({
      notifications: [notifications[1]], nextCursor: null, unreadTotal: 1
    });
    expect(queries.findCursor).toHaveBeenCalledWith({
      where: { id: cursor, userId }, select: { id: true }
    });
    expect(queries.findNotifications).toHaveBeenCalledWith({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 3, cursor: { id: cursor }, skip: 1
    });
  });

  it("uses the ID to break ties when creation timestamps match", async () => {
    const tied = [
      { ...notifications[1]!, createdAt: notifications[0]!.createdAt },
      notifications[0]!
    ];
    queries.findNotifications.mockResolvedValue(tied);

    await expect(getNotifications(userId, { limit: 1 })).resolves.toEqual({
      notifications: [tied[0]], nextCursor: tied[0]!.id, unreadTotal: 1
    });
    expect(queries.findNotifications).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] })
    );
  });

  it.each([1, 100])("accepts the boundary limit %s", async limit => {
    await getNotifications(userId, { limit });
    expect(queries.findNotifications).toHaveBeenCalledWith(
      expect.objectContaining({ take: limit + 1 })
    );
  });

  it.each([0, -1, 101, 1.5, NaN, Infinity])("rejects invalid limit %s before querying", async limit => {
    await expect(getNotifications(userId, { limit })).rejects.toMatchObject({
      code: "INVALID_NOTIFICATION_LIMIT"
    });
    expect(queries.findCursor).not.toHaveBeenCalled();
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each(["", "not-a-uuid", undefined, null])("rejects invalid user ID %s before querying", async invalidId => {
    await expect(getNotifications(invalidId as unknown as string)).rejects.toMatchObject({
      code: "INVALID_USER_ID"
    });
    expect(queries.findCursor).not.toHaveBeenCalled();
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each(["", "not-a-uuid", null])("rejects malformed cursor %s before querying", async cursor => {
    await expect(getNotifications(userId, { cursor: cursor as unknown as string })).rejects.toMatchObject({
      code: "INVALID_NOTIFICATION_CURSOR"
    });
    expect(queries.findCursor).not.toHaveBeenCalled();
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it.each(["missing", "owned by another user"])("rejects a cursor that is %s", async () => {
    queries.findCursor.mockResolvedValue(null);
    await expect(getNotifications(userId, { cursor: notifications[0]!.id })).rejects.toEqual(
      new NotificationListError("INVALID_NOTIFICATION_CURSOR", "Invalid notification cursor")
    );
    expect(queries.findCursor).toHaveBeenCalledWith({
      where: { id: notifications[0]!.id, userId }, select: { id: true }
    });
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it("propagates a failed cursor lookup without querying notifications", async () => {
    const error = new Error("Cursor lookup failed");
    queries.findCursor.mockRejectedValue(error);
    await expect(getNotifications(userId, { cursor: notifications[0]!.id })).rejects.toBe(error);
    expect(queries.findNotifications).not.toHaveBeenCalled();
  });

  it("reports database failures instead of pretending the list is empty", async () => {
    const error = new Error("Notification query failed");
    queries.findNotifications.mockRejectedValue(error);
    await expect(getNotifications(userId)).rejects.toBe(error);
  });
});
