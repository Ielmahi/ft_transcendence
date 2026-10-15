import { PrismaClient, Role, Locale, UserStatus } from "../src/generated/prisma/index.js";

const prisma = new PrismaClient();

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

async function seedCities() {
  console.log("Seeding cities...");
  for (const city of MOROCCAN_CITIES) {
    await prisma.city.upsert({
      where: { slug: city.slug },
      update: {},
      create: city,
    });
  }
}

async function main() {
  console.log("Seeding database (clean 8-table ménage schema)...");
  
  // 1. Seed all cities
  await seedCities();

  // Fetch Casablanca for provider and booking references
  const casablanca = await prisma.city.findUniqueOrThrow({
    where: { slug: "casablanca" },
  });

  const dummyHash = "$argon2id$v=19$m=65536,t=3,p=4$dummyhashfortestingseed";

  // 2. Seed Customer User
  const customer = await prisma.user.upsert({
    where: { email: "customer@example.com" },
    update: {},
    create: {
      email: "customer@example.com",
      passwordHash: dummyHash,
      fullName: "Fatima Ezzahra",
      phone: "+212600000001",
      role: Role.customer,
      locale: Locale.fr,
      status: UserStatus.active,
    },
  });

  // 3. Seed Provider User
  const providerUser = await prisma.user.upsert({
    where: { email: "cleaner@example.com" },
    update: {},
    create: {
      email: "cleaner@example.com",
      passwordHash: dummyHash,
      fullName: "Khadija Bennani",
      phone: "+212600000002",
      role: Role.provider,
      locale: Locale.fr,
      status: UserStatus.active,
    },
  });

  // 4. Seed ProviderProfile
  const providerProfile = await prisma.providerProfile.upsert({
    where: { userId: providerUser.id },
    update: {},
    create: {
      userId: providerUser.id,
      cityId: casablanca.id,
      bio: "Nettoyage résidentiel et repassage professionnel, 5 ans d'expérience.",
      hourlyRate: 60.0,
      isAvailable: true,
      ratingAvg: 0.0,
      reviewCount: 0,
    },
  });

  // 5. Seed Completed Booking for Review Testing
  const booking = await prisma.booking.create({
    data: {
      customerId: customer.id,
      providerId: providerProfile.id,
      cityId: casablanca.id,
      address: "24 Bd d'Anfa, Maarif, Casablanca",
      hours: 3,
      price: 180.0, // 3 hours * 60.00 MAD/hr
      status: "completed",
      scheduledAt: new Date(),
    },
  });

  console.log("\n==========================================");
  console.log("Seeding complete! Copy these IDs for testing:");
  console.log("==========================================");
  console.log(`export CUSTOMER_ID="${customer.id}"`);
  console.log(`export PROVIDER_ID="${providerProfile.id}"`);
  console.log(`export BOOKING_ID="${booking.id}"`);
  console.log("==========================================\n");
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });