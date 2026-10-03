import { PrismaClient, Role } from "../src/generated/prisma/index.js";
import { hashPassword } from "../src/lib/auth/password.ts"; // adjust path if needed

const prisma = new PrismaClient();

async function main() {
  const defaultPassword = "Password1234!";
  const passwordHash = await hashPassword(defaultPassword);

  // 1. Seed Customer
  const customer = await prisma.user.upsert({
    where: { email: "customer@test.com" },
    update: {},
    create: {
      email: "customer@test.com",
      fullName: "Test Customer",
      role: Role.customer,
      passwordHash: passwordHash,
    },
  });

  // 2. Seed Provider
  const provider = await prisma.user.upsert({
    where: { email: "provider@test.com" },
    update: {},
    create: {
      email: "provider@test.com",
      fullName: "Test Provider",
      role: Role.provider,
      passwordHash: passwordHash,
    },
  });

  console.log("Seeding finished successfully:");
  console.log({ customerId: customer.id, providerId: provider.id });
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });