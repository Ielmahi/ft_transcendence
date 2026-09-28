import { Link } from "react-router";
import { CleanerCard, type CleanerSummary } from "../components/provider/CleanerCard";
import { Button } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { Ornament } from "../components/ui/Ornament";

const featured: CleanerSummary[] = [
  {
    id: "1",
    fullName: "Fatima Zahra",
    photoUrl: "/images/cleaner-1.jpg",
    city: "Casablanca",
    hourlyRate: 60,
    ratingAvg: 4.9,
    reviewCount: 124,
    bio: "Ménage complet, repassage et vitres. Travail soigné et ponctuel.",
    isAvailable: true,
  },
  {
    id: "2",
    fullName: "Khadija Amrani",
    photoUrl: "/images/cleaner-2.jpg",
    city: "Casablanca",
    hourlyRate: 55,
    ratingAvg: 4.8,
    reviewCount: 96,
    bio: "Repassage et rangement. Discrète, rapide et organisée.",
    isAvailable: true,
  },
  {
    id: "3",
    fullName: "Youssef Alami",
    photoUrl: "/images/cleaner-3.jpg",
    city: "Casablanca",
    hourlyRate: 65,
    ratingAvg: 4.9,
    reviewCount: 210,
    bio: "Vitres, grand ménage et nettoyage après travaux.",
    isAvailable: true,
  },
];

const CITIES = ["Casablanca", "Rabat", "Marrakech", "Tanger", "Fès", "Agadir"];

const TRUST = [
  "Real customer reviews",
  "Cleaners in your area",
  "Clear hourly prices",
  "A stronger local economy",
];

const STEPS = [
  { title: "Choose your city", text: "Tell us where you need help at home." },
  { title: "Pick a cleaner", text: "Compare hourly rates, ratings and reviews." },
  { title: "Book the hours", text: "The price is simply hours × the hourly rate." },
  { title: "Rate the work", text: "Leave a review once the job is done." },
];

/* The photo sits under the text, so the cream fades over its left side until
   the headline is readable. Written as a gradient rather than a second image
   so it follows the sand token. */
const heroFade =
  "linear-gradient(to right," +
  " var(--color-sand) 0%," +
  " var(--color-sand) 34%," +
  " color-mix(in srgb, var(--color-sand) 55%, transparent) 50%," +
  " transparent 72%)";

export function Landing() {
  return (
    <div>
      {/* ---------- hero: full width, photo bleeding to the edges ---------- */}
      <section className="relative isolate bg-sand">
        <img
          src="/images/hero.jpg"
          alt="A cleaner at work in a Moroccan home"
          className="absolute inset-0 h-full w-full object-cover object-[right_10%]"
        />
        <div className="absolute inset-0 hidden lg:block" style={{ background: heroFade }} />
        {/* Small screens have no room for a side-by-side split. */}
        <div className="absolute inset-0 bg-sand/85 lg:hidden" />

        <Container className="relative py-16 sm:py-20 lg:py-28">
          <div className="max-w-xl">
            <p className="text-xs uppercase tracking-[0.2em] text-clay-500">
              Trusted local cleaners
              <br />
              across Morocco
            </p>

            <h1 className="mt-6 font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              Local experts.
              <br />
              Trusted work.
            </h1>

            <p className="mt-6 text-lg text-muted">
              Home cleaning, done right.
              <br />
              Skilled cleaners near you.
            </p>

            <form className="mt-10 flex flex-col gap-2 rounded-card bg-surface p-2 shadow-sm sm:flex-row">
              <label className="flex flex-1 items-center px-3">
                <span className="sr-only">City</span>
                <select
                  className="h-11 w-full bg-transparent text-sm focus:outline-none"
                  defaultValue="Casablanca"
                >
                  {CITIES.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
              </label>

              <Button type="submit">Find a cleaner →</Button>
            </form>

            <ul className="mt-8 grid gap-3 text-sm text-ink/80 sm:grid-cols-2">
              {TRUST.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Ornament className="h-4 w-4 shrink-0 text-clay-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </Container>

        <p className="absolute bottom-8 end-8 hidden text-end font-script text-xl leading-tight text-white drop-shadow lg:block">
          Fiers de notre
          <br />
          savoir-faire
        </p>
      </section>

      {/* ---------- featured cleaners ---------- */}
      <Container className="py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl">Featured cleaners in Casablanca</h2>
          <Link
            to="/cleaners"
            className="whitespace-nowrap text-sm text-brand-600 underline underline-offset-4 hover:text-brand-700"
          >
            See all cleaners →
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((cleaner) => (
            <CleanerCard key={cleaner.id} cleaner={cleaner} />
          ))}
        </div>
      </Container>

      {/* ---------- how it works ---------- */}
      <Container className="pb-16">
        <h2 className="font-display text-3xl">How it works</h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="space-y-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 font-medium text-brand-600">
                {index + 1}
              </span>
              <h3 className="font-semibold">{step.title}</h3>
              <p className="text-sm text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </Container>

      {/* ---------- closing band: full width ---------- */}
      <section className="relative isolate">
        <img
          src="/images/city-band.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-[center_82%]"
        />

        <Container className="relative py-18">
          <p className="font-script text-3xl leading-tight text-clay-600">
            Same people.
            <br />
            Brighter Morocco.
          </p>
        </Container>
      </section>
    </div>
  );
}
