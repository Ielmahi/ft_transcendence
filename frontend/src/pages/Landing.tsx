import { Link } from "react-router";
import { CleanerCard, type CleanerSummary } from "../components/provider/CleanerCard";
import { Button } from "../components/ui/Button";

/* Sample data until GET /api/v1/providers exists. */
const featured: CleanerSummary[] = [
  {
    id: "1",
    fullName: "Fatima Zahra",
    city: "Casablanca",
    hourlyRate: 60,
    ratingAvg: 4.9,
    reviewCount: 124,
    bio: "Ménage complet, repassage et vitres. Dix ans d'expérience.",
    isAvailable: true,
  },
  {
    id: "2",
    fullName: "Salma Bennani",
    city: "Casablanca",
    hourlyRate: 50,
    ratingAvg: 4.6,
    reviewCount: 38,
    bio: "Travail soigné, ponctuelle, produits écologiques.",
    isAvailable: true,
  },
  {
    id: "3",
    fullName: "Amal Idrissi",
    city: "Casablanca",
    hourlyRate: 70,
    ratingAvg: 4.8,
    reviewCount: 61,
    bio: "Grand ménage, après travaux, vitres en hauteur.",
    isAvailable: true,
  },
];

const CITIES = ["Casablanca", "Rabat", "Marrakech", "Tanger", "Fès"];

const STEPS = [
  { title: "Choose your city", text: "Tell us where you need help." },
  { title: "Pick a cleaner", text: "Compare rates, ratings and reviews." },
  { title: "Book the hours", text: "The price is hours × the hourly rate." },
  { title: "Rate the work", text: "Leave a review once the job is done." },
];

export function Landing() {
  return (
    <div className="space-y-16">
      <section className="rounded-card bg-sand p-8 sm:p-12">
        <p className="text-sm uppercase tracking-widest text-clay-500">
          Home cleaning across Morocco
        </p>

        <h1 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">
          Local experts.
          <br />
          Trusted work.
        </h1>

        <p className="mt-4 max-w-md text-muted">
          Book a trusted cleaner near you. Fair prices, real reviews.
        </p>

        <form className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
          <select
            className="h-11 flex-1 rounded-field border border-line bg-surface px-3"
            defaultValue="Casablanca"
          >
            {CITIES.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
          <Button type="submit">Find a cleaner →</Button>
        </form>
      </section>

      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl">Cleaners in Casablanca</h2>
          <Link to="/cleaners" className="text-sm text-brand-600 hover:underline">
            See all cleaners →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((cleaner) => (
            <CleanerCard key={cleaner.id} cleaner={cleaner} />
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="font-display text-2xl">How it works</h2>
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="space-y-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 font-medium text-brand-600">
                {index + 1}
              </span>
              <h3 className="font-medium">{step.title}</h3>
              <p className="text-sm text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-card border border-line bg-surface p-8">
        <h2 className="font-display text-2xl">Other trades are coming</h2>
        <p className="mt-2 text-muted">
          Plomberie and beauté will join M3allem.ma once cleaning runs smoothly.
        </p>
      </section>
    </div>
  );
}
