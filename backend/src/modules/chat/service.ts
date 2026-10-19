import { db } from "../../lib/db.ts";
import type { Prisma } from "../../generated/prisma/client.js";

export async function checkBookingAccess(bookingId: string, userId: string) {
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      provider: {
        select: { userId: true }
      }
    }
  });

  if (booking === null) {
    return false;
  }

  if (booking.customerId === userId) {
    return true;
  }

  return booking.provider.userId === userId;
}

export class SendMessageError extends Error {
  readonly code: "CHAT_ACCESS_DENIED" | "INVALID_MESSAGE" | "CHAT_CLOSED";

  constructor(code: SendMessageError["code"], message: string) {
    super(message);
    this.name = "SendMessageError";
    this.code = code;
  }
}

export async function sendMessage(
  bookingId: string,
  userId: string,
  text: string
) {
  if (typeof text !== "string" || text.trim() === "" || text.trim().length > 2000) {
    throw new SendMessageError("INVALID_MESSAGE", "Message text must contain 1 to 2000 characters");
  }

  return db.$transaction(async tx => {
    // Hold this booking's row until the message commits. A simultaneous
    // completion/cancellation must not slip between the status check and save.
    await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${bookingId}::uuid FOR UPDATE`;
    const booking = await tx.booking.findUnique({
      where: { id: bookingId }, include: { provider: { select: { userId: true } } }
    });
    if (!booking || (booking.customerId !== userId && booking.provider.userId !== userId)) {
      throw new SendMessageError("CHAT_ACCESS_DENIED", "You cannot send messages to this booking");
    }
    if (booking.status !== "accepted") {
      throw new SendMessageError("CHAT_CLOSED", "Messages can only be sent on accepted bookings");
    }

    return tx.message.create({
      data: { bookingId, senderId: userId, body: text.trim() }
    });
  });
}

export class ChatReadError extends Error {
  readonly code: "CHAT_ACCESS_DENIED" | "INVALID_USER_ID";

  constructor(code: ChatReadError["code"], message: string) {
    super(message);
    this.name = "ChatReadError";
    this.code = code;
  }
}

export async function getConversations(userId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new ChatReadError("INVALID_USER_ID", "A valid user ID is required");
  }
  const bookings = await db.booking.findMany({
    where: {
      OR: [{ customerId: userId }, { provider: { userId } }],
      // Accepted bookings can start a conversation. Keep existing history
      // visible even if the booking was later completed or cancelled.
      AND: [{ OR: [{ status: "accepted" }, { messages: { some: {} } }] }]
    },
    select: {
      id: true, status: true, createdAt: true, customerId: true,
      customer: { select: { id: true, fullName: true, avatarPath: true } },
      provider: { select: { user: { select: { id: true, fullName: true, avatarPath: true } } } },
      messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 },
      _count: { select: { messages: { where: { senderId: { not: userId }, readAt: null } } } }
    }
  });
  bookings.sort((a, b) => {
    const lastA = a.messages[0]?.createdAt ?? a.createdAt;
    const lastB = b.messages[0]?.createdAt ?? b.createdAt;
    return lastB.getTime() - lastA.getTime() || b.id.localeCompare(a.id);
  });
  return { conversations: bookings.map(booking => {
    const other = booking.customerId === userId ? booking.provider.user : booking.customer;
    return {
      bookingId: booking.id, status: booking.status,
      otherUser: { id: other.id, fullName: other.fullName, avatarUrl: other.avatarPath },
      unreadCount: booking._count.messages,
      lastMessage: booking.messages[0] ?? null
    };
  }) };
}

export async function markConversationAsRead(bookingId: string, userId: string) {
  if (!await checkBookingAccess(bookingId, userId)) {
    throw new ChatReadError("CHAT_ACCESS_DENIED", "You cannot read messages from this booking");
  }
  const readAt = new Date();
  const result = await db.message.updateMany({
    where: { bookingId, senderId: { not: userId }, readAt: null, createdAt: { lte: readAt } },
    data: { readAt }
  });
  return { updatedCount: result.count, readAt };
}

export interface MessageHistoryOptions {
  limit?: number;
  cursor?: string;
}

export class MessageHistoryError extends Error {
  readonly code: "CHAT_ACCESS_DENIED" | "INVALID_HISTORY_LIMIT" | "INVALID_HISTORY_CURSOR";

  constructor(code: MessageHistoryError["code"], message: string) {
    super(message);
    this.name = "MessageHistoryError";
    this.code = code;
  }
}

export async function getMessageHistory(
  bookingId: string,
  userId: string,
  options: MessageHistoryOptions = {}
) {
  const hasAccess = await checkBookingAccess(bookingId, userId);

  if (!hasAccess) {
    throw new MessageHistoryError("CHAT_ACCESS_DENIED", "You cannot read messages from this booking");
  }

  let limit = options.limit;
  const cursor = options.cursor;

  if (limit === undefined) {
    limit = 50;
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new MessageHistoryError("INVALID_HISTORY_LIMIT", "Message history limit must be an integer between 1 and 100");
  }

  if (cursor !== undefined) {
    // Message IDs use the UUID format stored in our database.
    const uuidFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (typeof cursor !== "string" || !uuidFormat.test(cursor)) {
      throw new MessageHistoryError("INVALID_HISTORY_CURSOR", "Invalid message history cursor");
    }

    // A cursor must belong to this booking, not another conversation.
    const cursorMessage = await db.message.findFirst({
      where: { id: cursor, bookingId },
      select: { id: true }
    });

    if (cursorMessage === null) {
      throw new MessageHistoryError("INVALID_HISTORY_CURSOR", "Invalid message history cursor");
    }
  }

  const query: Prisma.MessageFindManyArgs = {
    where: { bookingId },
    // Fetch newest first; the ID breaks ties for equal timestamps.
    orderBy: [
      { createdAt: "desc" },
      { id: "desc" }
    ],
    // One extra message lets us check whether another page exists.
    take: limit + 1
  };

  if (cursor !== undefined) {
    query.cursor = { id: cursor };
    query.skip = 1; // Do not include the cursor message again.
  }

  const rows = await db.message.findMany(query);

  const hasMore = rows.length > limit;
  const messages = rows.slice(0, limit);

  // The database gives us newest first. The chat displays oldest first.
  messages.reverse();

  let nextCursor: string | null = null;
  const oldestMessage = messages[0];

  if (hasMore && oldestMessage !== undefined) {
    nextCursor = oldestMessage.id;
  }

  return {
    messages,
    nextCursor
  };
}
