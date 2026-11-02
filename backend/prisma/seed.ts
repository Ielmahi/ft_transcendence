/* Demo data for local dev and the evaluation. Safe to run more than once:
   every row is upserted or looked up first, so a second run changes nothing.

     make seed

   All accounts share DEMO_PASSWORD (the same one the frontend shows). */

import { PrismaClient, Role, Locale, UserStatus, BookingStatus } from "../src/generated/prisma/index.js";
import { hashPassword } from "../src/lib/auth/password.ts";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "menage-demo-2026";

const MOROCCAN_CITIES = [
  { slug: "casablanca", nameFr: "Casablanca", nameAr: "الدار البيضاء", nameEn: "Casablanca" },
  { slug: "rabat",      nameFr: "Rabat",      nameAr: "الرباط",        nameEn: "Rabat" },
  { slug: "marrakech",  nameFr: "Marrakech",  nameAr: "مراكش",         nameEn: "Marrakech" },
  { slug: "tanger",     nameFr: "Tanger",     nameAr: "طنجة",          nameEn: "Tangier" },
  { slug: "fes",        nameFr: "Fès",        nameAr: "فاس",           nameEn: "Fez" },
  { slug: "agadir",     nameFr: "Agadir",     nameAr: "أكادير",        nameEn: "Agadir" },
  { slug: "meknes",     nameFr: "Meknès",     nameAr: "مكناس",         nameEn: "Meknes" },
  { slug: "oujda",      nameFr: "Oujda",      nameAr: "وجدة",          nameEn: "Oujda" },
  { slug: "kenitra",    nameFr: "Kénitra",    nameAr: "القنيطرة",      nameEn: "Kenitra" },
  { slug: "tetouan",    nameFr: "Tétouan",    nameAr: "تطوان",         nameEn: "Tetouan" },
];

const CUSTOMERS = [
  { email: "client@m3allem.ma", fullName: "Nadia Berrada", phone: "+212612345678" },
  { email: "youssef@m3allem.ma", fullName: "Youssef Alaoui", phone: "+212612345679" },
];

const CLEANERS = [
  { email: "cleaner@m3allem.ma", fullName: "Fatima Zahra", city: "casablanca", rate: 60,
    bio: "Nettoyage résidentiel et repassage, 5 ans d'expérience." },
  { email: "khadija@m3allem.ma", fullName: "Khadija Bennani", city: "casablanca", rate: 55,
    bio: "Grand ménage, vitres et cuisine." },
  { email: "amina@m3allem.ma", fullName: "Amina Tazi", city: "rabat", rate: 50,
    bio: "Ménage régulier pour appartements et bureaux." },
  { email: "salma@m3allem.ma", fullName: "Salma Idrissi", city: "marrakech", rate: 45,
    bio: "Ménage de riads et maisons d'hôtes." },
  { email: "hanane@m3allem.ma", fullName: "Hanane Chraibi", city: "tanger", rate: 50,
    bio: "Nettoyage après travaux et déménagement." },
];

async function upsertUser(email: string, fullName: string, phone: string | null, role: Role, passwordHash: string) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, passwordHash, fullName, phone, role, locale: Locale.fr, status: UserStatus.active },
  });
}

async function main() {
  console.log("Seeding cities...");
  for (const city of MOROCCAN_CITIES) {
    await prisma.city.upsert({ where: { slug: city.slug }, update: {}, create: city });
  }
  const cities = new Map((await prisma.city.findMany()).map((c) => [c.slug, c]));

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  console.log("Seeding users...");
  await upsertUser("admin@m3allem.ma", "Admin", null, Role.admin, passwordHash);

  const customers = [];
  for (const c of CUSTOMERS) {
    customers.push(await upsertUser(c.email, c.fullName, c.phone, Role.customer, passwordHash));
  }

  const providers = [];
  for (const c of CLEANERS) {
    const user = await upsertUser(c.email, c.fullName, null, Role.provider, passwordHash);
    providers.push(
      await prisma.providerProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, cityId: cities.get(c.city)!.id, bio: c.bio, hourlyRate: c.rate, isAvailable: true },
      }),
    );
  }

  console.log("Seeding bookings...");
  const casablanca = cities.get("casablanca")!;
  const bookings = [
    { customer: customers[0], provider: providers[0], hours: 3, status: BookingStatus.completed, daysFromNow: -7 },
    { customer: customers[0], provider: providers[1], hours: 2, status: BookingStatus.accepted, daysFromNow: 3 },
    { customer: customers[1], provider: providers[0], hours: 4, status: BookingStatus.requested, daysFromNow: 5 },
  ];
  for (const b of bookings) {
    const exists = await prisma.booking.findFirst({
      where: { customerId: b.customer.id, providerId: b.provider.id, status: b.status },
    });
    if (exists) continue;
    await prisma.booking.create({
      data: {
        customerId: b.customer.id,
        providerId: b.provider.id,
        cityId: casablanca.id,
        address: "24 Bd d'Anfa, Maarif, Casablanca",
        hours: b.hours,
        price: b.hours * Number(b.provider.hourlyRate),
        status: b.status,
        scheduledAt: new Date(Date.now() + b.daysFromNow * 86_400_000),
      },
    });
  }

  console.log(`\nSeed complete. Log in with any *@m3allem.ma account, password: ${DEMO_PASSWORD}\n`);
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
