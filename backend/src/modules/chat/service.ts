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
