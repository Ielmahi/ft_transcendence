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
  readonly code: "CHAT_ACCESS_DENIED" | "INVALID_MESSAGE";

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
  if (typeof text !== "string" || text.trim() === "") {
    throw new SendMessageError("INVALID_MESSAGE", "Message text is required");
  }

  const hasAccess = await checkBookingAccess(bookingId, userId);

  if (!hasAccess) {
    throw new SendMessageError("CHAT_ACCESS_DENIED", "You cannot send messages to this booking");
  }

  return await db.message.create({
    data: {
      bookingId: bookingId,
      senderId: userId,
      body: text.trim()
    }
  });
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
