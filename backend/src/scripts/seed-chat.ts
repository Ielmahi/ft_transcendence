// Local demo data for testing the chat service. Safe to run more than once.
import { randomUUID } from "node:crypto";
import { db } from "../lib/db.ts";
import { hashPassword } from "../lib/auth/password.ts";

const DEMO_BOOKING_ID = "3c064864-70af-4cab-a7a8-a6e92a64eb81";

try {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Run this demo setup with NODE_ENV=development.");
  }

  // These accounts are for service tests; no shared login password is created.
  const passwordHash = await hashPassword(randomUUID());

  const ids = await db.$transaction(async (tx) => {
    const city = await tx.city.upsert({
      where: { slug: "boxee-chat-demo" },
      update: {},
      create: {
        slug: "boxee-chat-demo",
        nameFr: "Ville de test",
        nameAr: "مدينة تجريبية",
        nameEn: "Chat demo city"
      }
    });

    const customer = await tx.user.upsert({
      where: { email: "boxee-chat-customer@example.invalid" },
      update: {},
      create: {
        email: "boxee-chat-customer@example.invalid",
        fullName: "Chat Demo Customer",
        role: "customer",
        passwordHash
      }
    });

    const cleaner = await tx.user.upsert({
      where: { email: "boxee-chat-cleaner@example.invalid" },
      update: {},
      create: {
        email: "boxee-chat-cleaner@example.invalid",
        fullName: "Chat Demo Cleaner",
        role: "provider",
        passwordHash
      }
    });

    const profile = await tx.providerProfile.upsert({
      where: { userId: cleaner.id },
      update: {},
      create: {
        userId: cleaner.id,
        cityId: city.id,
        hourlyRate: 50
      }
    });

    const booking = await tx.booking.upsert({
      where: { id: DEMO_BOOKING_ID },
      update: {},
      create: {
        id: DEMO_BOOKING_ID,
        customerId: customer.id,
        providerId: profile.id,
        cityId: city.id,
        address: "Demo address for chat testing",
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        hours: 2,
        price: 100,
        status: "accepted"
      }
    });

    return {
      bookingId: booking.id,
      customerId: customer.id,
      cleanerUserId: cleaner.id
    };
  });

  console.log("Chat demo data is ready:");
  console.log(JSON.stringify(ids, null, 2));
} finally {
  await db.$disconnect();
}
