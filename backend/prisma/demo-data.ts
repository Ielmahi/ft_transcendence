/* Generated demo population for `make seed`: 105 extra cleaners across every
   city, the customers who review them, and the review text itself.

   Everything comes from a fixed-seed random generator, so each run builds the
   exact same people with the same photos, and the seed's upserts make a second
   run a no-op. Photos are prisma/seed-avatars/w-<n>.jpg and m-<n>.jpg. */

// mulberry32: tiny deterministic PRNG.
export function createRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
    shuffle: <T>(list: readonly T[]): T[] => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

// Portraits checked by hand: no sunglasses, joke shots or duplicates.
const WOMEN_PHOTOS = [0, 1, 2, 3, 4, 6, 8, 10, 11, 12, 13, 14, 15, 17, 19, 20, 23, 24, 25, 26, 27, 29, 30, 31, 32,
  36, 37, 40, 41, 42, 43, 44, 45, 46, 48, 49, 50, 52, 53, 54, 57, 59, 60, 61, 63, 64, 66, 67, 68, 69, 71, 72, 73,
  74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 86, 87, 88, 90, 91, 93, 94, 95, 96, 97].map((n) => `w-${n}.jpg`);
const MEN_PHOTOS = [1, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16, 18, 19, 20, 21, 22, 24, 26, 27, 28, 29, 30, 31, 32,
  33, 34, 35, 36, 37, 38, 40, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63,
  64, 65, 68, 69, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 85, 86, 88, 89, 90, 91, 92, 94, 95, 96,
  97].map((n) => `m-${n}.jpg`);

const WOMEN_NAMES = [
  "Aicha", "Asmae", "Bouchra", "Btissam", "Chaimae", "Dounia", "Fadwa", "Fatiha", "Ghita", "Hafsa", "Hajar",
  "Hasna", "Hayat", "Hiba", "Ikram", "Jamila", "Kawtar", "Kenza", "Latifa", "Lamia", "Loubna", "Malika", "Manal",
  "Maryam", "Mouna", "Nabila", "Naima", "Najat", "Nawal", "Nisrine", "Noura", "Oumaima", "Rajae", "Rania", "Rim",
  "Saadia", "Safae", "Sanaa", "Siham", "Soukaina", "Souad", "Wafae", "Widad", "Yasmine", "Yousra", "Zakia",
  "Zohra", "Houria", "Habiba", "Khaoula", "Ilham", "Hind", "Sara", "Ibtissam", "Amal", "Rachida", "Fouzia",
  "Salwa", "Touria", "Hakima", "Najia", "Majda", "Chama", "Inass", "Nora", "Sabah", "Hanae", "Mariam", "Asmaa",
  "Ouafae", "Fatna", "Sofia", "Lina",
];
const MEN_NAMES = [
  "Abdelali", "Abdelkader", "Abdellah", "Adil", "Ahmed", "Amine", "Anas", "Ayoub", "Aziz", "Badr", "Bilal",
  "Brahim", "Driss", "Fouad", "Hamza", "Hassan", "Hicham", "Ismail", "Jamal", "Jawad", "Karim", "Khalid",
  "Lahcen", "Mohamed", "Mounir", "Mustapha", "Nabil", "Noureddine", "Othmane", "Reda", "Saad", "Said", "Samir",
  "Soufiane", "Tarik", "Walid", "Yassine", "Younes", "Zakaria", "Mehdi", "Hamid", "Abdelhak", "Taha", "Ilyas",
  "Marouane", "Achraf", "Zouhair", "Imad", "Ali", "Yahya", "Haytham", "Kamal", "Hakim", "Larbi", "Mourad",
  "Aymane", "Nizar", "Adnane", "Ibrahim", "Abderrahim", "Chakib", "Redouane", "Anouar", "Ilias", "Ghali",
  "Hatim", "Wassim", "Selim", "Nassim",
];
const LAST_NAMES = [
  "Alami", "Amrani", "Andaloussi", "Ait Ali", "Ait Taleb", "Bakkali", "Belhaj", "Benali", "Benkirane", "Bennis",
  "Bensouda", "Bouazza", "Boukhari", "Bouzid", "Chafik", "Chaoui", "Cherkaoui", "Daoudi", "El Amrani",
  "El Idrissi", "El Khatib", "El Mansouri", "Ennaji", "Essaidi", "Fassi Fihri", "Ghazi", "Guessous", "Hajji",
  "Hamdaoui", "Harrak", "Jabri", "Kabbaj", "Lamrani", "Lazrak", "Marzouki", "Mernissi", "Mouline", "Naciri",
  "Ouali", "Rahmouni", "Raji", "Saadi", "Sabri", "Slaoui", "Touzani", "Zerouali", "Ziani", "Zniber", "Hilali",
  "Kadiri", "Mekouar", "Benmoussa", "Boutaleb", "Ait Lhaj", "Berrechid", "Chraibi", "Bennouna", "Tahiri",
];

// How many of the 105 new cleaners go to each city (the big three get more).
const CITY_QUOTAS: Record<string, number> = {
  casablanca: 18, rabat: 15, marrakech: 15, tanger: 10, fes: 10,
  agadir: 9, meknes: 7, oujda: 7, kenitra: 7, tetouan: 7,
};

const CITY_NAMES: Record<string, string> = {
  casablanca: "Casablanca", rabat: "Rabat", marrakech: "Marrakech", tanger: "Tanger", fes: "Fès",
  agadir: "Agadir", meknes: "Meknès", oujda: "Oujda", kenitra: "Kénitra", tetouan: "Tétouan",
};

const NEIGHBOURHOODS: Record<string, string[]> = {
  casablanca: ["Maârif", "Gauthier", "Aïn Diab", "Bourgogne", "Oasis", "Californie", "Racine", "Sidi Maârouf"],
  rabat: ["Agdal", "Hay Riad", "Souissi", "Hassan", "L'Océan", "Les Orangers"],
  marrakech: ["Guéliz", "Hivernage", "Targa", "Palmeraie", "Majorelle", "Semlalia"],
  tanger: ["Malabata", "Iberia", "Marshan", "Boukhalef", "Moujahidine"],
  fes: ["Ville Nouvelle", "Atlas", "Narjiss", "Saïss", "Route d'Imouzzer"],
  agadir: ["Talborjt", "Founty", "Hay Mohammadi", "Dakhla", "Charaf"],
  meknes: ["Hamria", "Ville Nouvelle", "Marjane", "Plaisance"],
  oujda: ["Al Qods", "Lazaret", "Centre-ville", "Hay Al Andalous"],
  kenitra: ["Mimosas", "Bir Rami", "Centre-ville", "Val Fleuri"],
  tetouan: ["Wilaya", "Mhannech", "Touabel", "Avenue des FAR"],
};
const STREETS = ["Rue Ibn Sina", "Avenue Hassan II", "Rue Al Mansour", "Boulevard Mohammed V", "Rue des Roses",
  "Rue Ibn Batouta", "Avenue Moulay Youssef", "Rue Oued Fès", "Rue Al Fourat", "Avenue des Nations Unies"];

const SPECIALTIES = [
  "Ménage complet d'appartements et de villas",
  "Grand ménage, vitres et cuisine",
  "Repassage et entretien du linge",
  "Nettoyage après travaux et déménagement",
  "Entretien régulier de bureaux et cabinets",
  "Nettoyage des tapis, salons marocains et rideaux",
  "Désinfection des cuisines et salles de bain",
  "Ménage hebdomadaire pour familles",
  "Entretien de riads et maisons d'hôtes",
  "Vitres, balcons et terrasses",
  "Ménage écologique avec produits naturels",
  "Remise en état avant location ou vente",
  "Rangement, tri et organisation des placards",
  "Nettoyage des locations courte durée entre deux voyageurs",
];
const EXTRAS = [
  "Ponctuelle et soigneuse, j'apporte mes produits si besoin.",
  "Je travaille avec mon propre matériel professionnel.",
  "Disponible le week-end sur demande.",
  "Habituée aux maisons avec enfants et animaux.",
  "Références disponibles auprès de clients réguliers.",
  "Travail rapide sans rien laisser de côté.",
  "Discrétion et confiance avant tout.",
  "Je m'adapte à vos habitudes et à vos priorités.",
  "Interventions ponctuelles ou abonnement hebdomadaire.",
  "Parle arabe, français et un peu d'anglais.",
];

const REVIEWS_GOOD = {
  fr: [
    "Travail impeccable, l'appartement n'a jamais été aussi propre. Je recommande !",
    "Travail sérieux et ponctuel, jusque dans les moindres détails.",
    "Excellent service, la cuisine brille. Je reprends rendez-vous tous les mois.",
    "Rapide, efficace et très agréable. Rien à redire.",
    "Ponctuel et minutieux, les vitres sont parfaites.",
    "Très bon rapport qualité-prix, ravis du résultat.",
    "Grand ménage avant l'Aïd fait à la perfection, merci beaucoup !",
    "Personne de confiance, je laisse les clés sans souci.",
    "Les tapis et les salons sont comme neufs. Bravo !",
    "Super travail après les travaux, il ne restait plus un grain de poussière.",
    "Toujours le sourire et très professionnel. Une perle.",
    "Très bonne communication avant la visite, et un résultat au top.",
    "Ma mère est très exigeante et elle a été conquise.",
    "Repassage parfait, tout était plié et rangé.",
    "À l'heure, avec son matériel, travail soigné du début à la fin.",
    "Je recommande les yeux fermés.",
    "Salle de bain détartrée et étincelante, impressionnant.",
    "Efficace et discret, exactement ce que je cherchais.",
  ],
  en: [
    "Spotless work, the flat looks brand new. Highly recommended!",
    "Very professional and on time. Will definitely book again.",
    "Great attention to detail, especially in the kitchen.",
    "Friendly, fast and thorough. Couldn't ask for more.",
    "Cleaned our holiday rental between guests perfectly.",
  ],
  ar: [
    "خدمة ممتازة، الدار ولات نقية بزاف. شكرا بزاف!",
    "خدمة منظمة ومحترمة وفالوقت. ننصح بيها.",
    "خدمة نقية ومتقنة، غادي نعاود نطلبها.",
    "ناس ديال الثقة والمعقول. الله يعطيك الصحة.",
    "عمل رائع وسريع، المطبخ والحمام كيلمعو.",
  ],
};
const REVIEWS_OK = {
  fr: [
    "Bon travail dans l'ensemble, quelques coins oubliés.",
    "Correct, mais avec un peu de retard.",
    "Résultat satisfaisant, même si c'était un peu long.",
    "Bien pour le ménage courant, moins pour les vitres.",
  ],
  en: ["Good job overall, a couple of spots were missed."],
  ar: ["الخدمة مزيانة، غير شوية تعطلات فالوقت."],
};

function slug(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
}

export type DemoPerson = { email: string; fullName: string; avatar: string; createdDaysAgo: number };
export type DemoCleaner = DemoPerson & { city: string; rate: number; available: boolean; bio: string };

const rng = createRng(2026);
const usedEmails = new Set<string>();

function makePerson(first: string, last: string, avatar: string, createdDaysAgo: number): DemoPerson {
  const base = `${slug(first)}.${slug(last)}`;
  let email = `${base}@m3allem.ma`;
  for (let n = 2; usedEmails.has(email); n++) email = `${base}${n}@m3allem.ma`;
  usedEmails.add(email);
  return { email, fullName: `${first} ${last}`, avatar, createdDaysAgo };
}

const women = rng.shuffle(WOMEN_NAMES);
const men = rng.shuffle(MEN_NAMES);
const lastNames = rng.shuffle(LAST_NAMES);
let lastIndex = 0;
const nextLast = () => lastNames[lastIndex++ % lastNames.length];

// Photos: 66 women + 39 men become cleaners, 1 each for the demo logins, the
// rest review. Changing these splits re-assigns faces, so append, don't edit.
const W_CLEANERS = 66, M_CLEANERS = 39;

const cityQueue = rng.shuffle(Object.entries(CITY_QUOTAS).flatMap(([city, n]) => Array(n).fill(city) as string[]));
const RATES = [35, 40, 40, 45, 45, 50, 50, 50, 55, 55, 60, 60, 65, 70, 75, 80, 90];

function makeCleaner(first: string, avatar: string, woman: boolean): DemoCleaner {
  const person = makePerson(first, nextLast(), avatar, rng.int(220, 520));
  const city = cityQueue.pop()!;
  let extra = rng.pick(EXTRAS);
  if (!woman) extra = extra.replace("Ponctuelle et soigneuse", "Ponctuel et soigneux").replace("Habituée", "Habitué");
  const bio = `${rng.pick(SPECIALTIES)}. ${rng.int(2, 15)} ans d'expérience à ${CITY_NAMES[city]}. ${extra}`;
  return { ...person, city, rate: rng.pick(RATES), available: rng.next() < 0.87, bio };
}

export const DEMO_CLEANERS: DemoCleaner[] = rng.shuffle([
  ...WOMEN_PHOTOS.slice(0, W_CLEANERS).map((photo, i) => makeCleaner(women[i], photo, true)),
  ...MEN_PHOTOS.slice(0, M_CLEANERS).map((photo, i) => makeCleaner(men[i], photo, false)),
]);

// Photos for the two demo logins (Nadia, Youssef).
export const DEMO_LOGIN_AVATARS = {
  "client@m3allem.ma": WOMEN_PHOTOS[W_CLEANERS],
  "youssef@m3allem.ma": MEN_PHOTOS[M_CLEANERS],
};

export const DEMO_REVIEWERS: DemoPerson[] = [
  ...WOMEN_PHOTOS.slice(W_CLEANERS + 1).map((photo, i) =>
    makePerson(women[W_CLEANERS + i] ?? rng.pick(WOMEN_NAMES), nextLast(), photo, rng.int(200, 600))),
  ...MEN_PHOTOS.slice(M_CLEANERS + 1, M_CLEANERS + 31).map((photo, i) =>
    makePerson(men[M_CLEANERS + i] ?? rng.pick(MEN_NAMES), nextLast(), photo, rng.int(200, 600))),
];

export function streetAddress(r: ReturnType<typeof createRng>, city: string) {
  return `${r.int(3, 180)} ${r.pick(STREETS)}, ${r.pick(NEIGHBOURHOODS[city])}, ${CITY_NAMES[city]}`;
}

// A cleaner's review history: 3-18 reviews, mostly 4-5 stars, with a
// per-cleaner quality so averages spread out between about 4.2 and 4.9.
export function reviewPlan(r: ReturnType<typeof createRng>) {
  const quality = r.next();
  const count = 3 + Math.floor(Math.pow(r.next(), 1.4) * 16);
  return Array.from({ length: count }, () => {
    const roll = r.next();
    let rating = roll < 0.5 + 0.4 * quality ? 5 : roll < 0.95 + 0.05 * quality ? 4 : 3;
    if (count < 6 && rating === 3) rating = 4; // one 3 would sink a short history
    const pool = rating >= 4 ? REVIEWS_GOOD : REVIEWS_OK;
    const lang = r.next();
    const texts = lang < 0.7 ? pool.fr : lang < 0.85 ? pool.en : pool.ar;
    const comment = r.next() < 0.88 ? r.pick(texts) : null;
    return { rating, comment };
  });
}
