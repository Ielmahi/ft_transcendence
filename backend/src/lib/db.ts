/* One Prisma client for the process. Importing this module more than once
   reuses the same instance and therefore the same connection pool. */

import { PrismaClient } from "../generated/prisma/client.js";

export const db = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});

export async function disconnect(): Promise<void> {
  await db.$disconnect();
}
