/* Demo data for local dev and the evaluation. Safe to run more than once:
   every row is upserted or looked up first, so a second run changes nothing.

     make seed

   All accounts share DEMO_PASSWORD (the same one the frontend shows). */

import { PrismaClient, Role, Locale, UserStatus, BookingStatus } from "../src/generated/prisma/index.js";
import { hashPassword } from "../src/lib/auth/password.ts";
import { copyFile, mkdir, access } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  DEMO_CLEANERS, DEMO_REVIEWERS, DEMO_LOGIN_AVATARS, createRng, reviewPlan, streetAddress,
} from "./demo-data.ts";

const DAY = 86_400_000;

// Demo profile photos live in prisma/seed-avatars/ and are copied into the
// uploads volume, which nginx serves at /uploads/.
const AVATAR_SOURCE = new URL("./seed-avatars/", import.meta.url);
const UPLOADS_DIR = new URL("../uploads/", import.meta.url);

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
  // Extra test providers, spread across cities and price points.
  { email: "meryem@m3allem.ma", fullName: "Meryem El Fassi", city: "fes", rate: 40,
    bio: "Ménage traditionnel, tapis et salons marocains." },
  { email: "zineb@m3allem.ma", fullName: "Zineb Amrani", city: "agadir", rate: 55,
    bio: "Entretien de villas et appartements de vacances." },
  { email: "laila@m3allem.ma", fullName: "Laila Ouazzani", city: "meknes", rate: 35,
    bio: "Ménage hebdomadaire, lessive et repassage." },
  { email: "samira@m3allem.ma", fullName: "Samira Benjelloun", city: "oujda", rate: 40,
    bio: "Nettoyage de cuisines et salles de bain en profondeur." },
  { email: "houda@m3allem.ma", fullName: "Houda Lahlou", city: "kenitra", rate: 45,
    bio: "Ménage pour familles avec enfants, produits écologiques." },
  { email: "imane@m3allem.ma", fullName: "Imane Sqalli", city: "tetouan", rate: 50,
    bio: "Grand ménage de printemps et rangement." },
  { email: "rachid@m3allem.ma", fullName: "Rachid Kettani", city: "casablanca", rate: 70,
    bio: "Nettoyage de bureaux et locaux commerciaux." },
  { email: "karima@m3allem.ma", fullName: "Karima Filali", city: "rabat", rate: 60,
    bio: "Vitres, façades et balcons, matériel professionnel." },
  { email: "ghizlane@m3allem.ma", fullName: "Ghizlane Senhaji", city: "marrakech", rate: 50,
    bio: "Entretien de riads, piscines et terrasses.", available: false },
  { email: "omar@m3allem.ma", fullName: "Omar Tahiri", city: "tanger", rate: 65,
    bio: "Nettoyage après chantier et désinfection.", available: false },
];

async function upsertUser(
  email: string, fullName: string, phone: string | null, role: Role, passwordHash: string, createdAt?: Date,
) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, passwordHash, fullName, phone, role, locale: Locale.fr, status: UserStatus.active, createdAt },
  });
}

// Gives a seeded user their demo photo, unless they already have an avatar
// (for example one uploaded by hand during testing). The photo defaults to
// seed-avatars/<email local part>.jpg.
async function seedAvatar(user: { id: string; email: string; avatarPath: string | null }, file?: string) {
  if (user.avatarPath) return;
  file ??= `${user.email.split("@")[0]}.jpg`;
  const source = new URL(file, AVATAR_SOURCE);
  try {
    await access(source);
  } catch {
    return; // no demo photo for this account
  }
  const filename = `seed-${file}`;
  await mkdir(UPLOADS_DIR, { recursive: true });
  await copyFile(source, new URL(filename, UPLOADS_DIR));
  await prisma.user.update({ where: { id: user.id }, data: { avatarPath: `/uploads/${filename}` } });
}

async function main() {
  console.log("Seeding cities...");
  for (const city of MOROCCAN_CITIES) {
    await prisma.city.upsert({ where: { slug: city.slug }, update: {}, create: city });
  }
  const cities = new Map((await prisma.city.findMany()).map((c) => [c.slug, c]));

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  console.log("Seeding users...");

  const customers = [];
  for (const c of CUSTOMERS) {
    const user = await upsertUser(c.email, c.fullName, c.phone, Role.customer, passwordHash);
    await seedAvatar(user, DEMO_LOGIN_AVATARS[c.email as keyof typeof DEMO_LOGIN_AVATARS]);
    customers.push(user);
  }

  const providers = [];
  for (const c of CLEANERS) {
    const user = await upsertUser(c.email, c.fullName, null, Role.provider, passwordHash);
    await seedAvatar(user);
    providers.push(
      await prisma.providerProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, cityId: cities.get(c.city)!.id, bio: c.bio, hourlyRate: c.rate, isAvailable: c.available ?? true },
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

  await seedDemoPopulation(cities, passwordHash);

  console.log(`\nSeed complete. Log in with any *@m3allem.ma account, password: ${DEMO_PASSWORD}\n`);
}

type CityMap = Map<string, { id: string; slug: string }>;

// The generated population from demo-data.ts: 105 more cleaners in every city,
// the customers who review them, and a review history for every demo cleaner.
async function seedDemoPopulation(cities: CityMap, passwordHash: string) {
  console.log(`Seeding ${DEMO_CLEANERS.length} demo cleaners...`);
  for (const c of DEMO_CLEANERS) {
    const createdAt = new Date(Date.now() - c.createdDaysAgo * DAY);
    const user = await upsertUser(c.email, c.fullName, null, Role.provider, passwordHash, createdAt);
    await seedAvatar(user, c.avatar);
    await prisma.providerProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id, cityId: cities.get(c.city)!.id, bio: c.bio,
        hourlyRate: c.rate, isAvailable: c.available, createdAt,
      },
    });
  }

  console.log(`Seeding ${DEMO_REVIEWERS.length} reviewers...`);
  const reviewers = [];
  for (const r of DEMO_REVIEWERS) {
    const createdAt = new Date(Date.now() - r.createdDaysAgo * DAY);
    const user = await upsertUser(r.email, r.fullName, null, Role.customer, passwordHash, createdAt);
    await seedAvatar(user, r.avatar);
    reviewers.push(user);
  }

  console.log("Seeding reviews...");
  // Only demo cleaners that have no reviews yet, so a rerun adds nothing and
  // real reviews left during testing are never mixed with generated ones.
  const profiles = await prisma.providerProfile.findMany({
    where: { user: { email: { endsWith: "@m3allem.ma" } }, reviews: { none: {} } },
    include: { user: { select: { email: true } }, city: { select: { slug: true } } },
  });

  const bookings = [];
  const reviews = [];
  for (const p of profiles) {
    // One generator per cleaner, keyed on the email, so each history is stable.
    const rng = createRng([...p.user.email].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261));
    const plan = reviewPlan(rng);
    const authors = rng.shuffle(reviewers);
    plan.forEach(({ rating, comment }, i) => {
      const hours = rng.int(2, 6);
      const scheduledAt = new Date(Date.now() - rng.int(4, 200) * DAY);
      scheduledAt.setUTCHours(rng.int(8, 14), rng.pick([0, 30]), 0, 0);
      const done = new Date(scheduledAt.getTime() + hours * 3_600_000);
      const reviewedAt = new Date(done.getTime() + rng.int(1, 60) * 3_600_000);
      const bookingId = randomUUID();
      bookings.push({
        id: bookingId,
        customerId: authors[i % authors.length].id,
        providerId: p.id,
        cityId: p.cityId,
        address: streetAddress(rng, p.city.slug),
        scheduledAt,
        hours,
        price: hours * Number(p.hourlyRate),
        status: BookingStatus.completed,
        createdAt: new Date(scheduledAt.getTime() - rng.int(1, 6) * DAY),
        updatedAt: done,
      });
      reviews.push({
        bookingId, customerId: authors[i % authors.length].id, providerId: p.id,
        rating, comment, createdAt: reviewedAt,
      });
    });
  }

  await prisma.$transaction([
    prisma.booking.createMany({ data: bookings }),
    prisma.review.createMany({ data: reviews }),
  ]);

  // Same aggregate the reviews service keeps up to date on every new review.
  const stats = await prisma.review.groupBy({
    by: ["providerId"], where: { providerId: { in: profiles.map((p) => p.id) } },
    _avg: { rating: true }, _count: { rating: true },
  });
  for (const s of stats) {
    await prisma.providerProfile.update({
      where: { id: s.providerId },
      data: { ratingAvg: Number((s._avg.rating ?? 0).toFixed(2)), reviewCount: s._count.rating },
    });
  }
  console.log(`  ${reviews.length} reviews for ${profiles.length} cleaners.`);
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
