import { db } from "../../lib/db.ts";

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

export async function sendMessage(
  bookingId: string,
  userId: string,
  text: string
) {
  if (typeof text !== "string" || text.trim() === "") {
    throw new Error("Message text is required");
  }

  const hasAccess = await checkBookingAccess(bookingId, userId);

  if (!hasAccess) {
    throw new Error("You cannot send messages to this booking");
  }

  return await db.message.create({
    data: {
      bookingId: bookingId,
      senderId: userId,
      body: text.trim()
    }
  });
}
