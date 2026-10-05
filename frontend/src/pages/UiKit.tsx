import { CleanerCard, type CleanerSummary } from "../components/provider/CleanerCard";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Icon, type IconName } from "../components/ui/Icon";
import { Input } from "../components/ui/Input";
import { Rating } from "../components/ui/Rating";
import { StatusPill } from "../components/ui/StatusPill";


const ICON_NAMES: IconName[] = [
  "search", "pin", "calendar", "clock", "check", "close",
  "chat", "bell", "user", "star", "arrow", "chevronDown",
];

const sampleCleaners: CleanerSummary[] = [
  {
    id: "1",
    fullName: "Fatima Zahra",
    city: "Casablanca",
    hourlyRate: 60,
    ratingAvg: 4.9,
    reviewCount: 124,
    bio: "Ménage complet, repassage et vitres. Dix ans d'expérience chez des particuliers.",
    isAvailable: true,
  },
  {
    id: "2",
    fullName: "Salma Bennani",
    city: "Rabat",
    hourlyRate: 50,
    ratingAvg: 4.6,
    reviewCount: 38,
    bio: "Travail soigné, ponctuelle, produits écologiques.",
    isAvailable: true,
  },
  {
    id: "3",
    fullName: "Amal Idrissi",
    city: "Marrakech",
    hourlyRate: 70,
    ratingAvg: 4.2,
    reviewCount: 9,
    isAvailable: false,
  },
];

export function UiKit() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12">
      <h1 className="font-display text-4xl">Design system</h1>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Variants</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Find a cleaner</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="ghost">See all →</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Sizes</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Full width</h2>
        <div className="max-w-sm">
          <Button fullWidth>Log in</Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Inputs</h2>
        <div className="grid max-w-md gap-4">
          <Input label="Email" type="email" placeholder="you@example.com" />
          <Input label="Hours" type="number" defaultValue={2} min={1} max={8} />
          <Input label="Address" error="Address is too short" />
          <Input label="City" value="Casablanca" disabled readOnly />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Avatars</h2>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name="Fatima Zahra" size="sm" />
          <Avatar name="Youssef Alami" />
          <Avatar name="Salma Bennani" size="lg" />
          <Avatar name="Omar Idrissi" online={true} />
          <Avatar name="Karim Tazi" online={false} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Statuses</h2>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status="requested" />
          <StatusPill status="accepted" />
          <StatusPill status="declined" />
          <StatusPill status="completed" />
          <StatusPill status="cancelled" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Ratings</h2>
        <div className="flex flex-col gap-2">
          <Rating value={4.9} count={124} />
          <Rating value={4.2} count={18} size="sm" />
          <Rating value={3} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Icons</h2>
        <div className="flex flex-wrap gap-6">
          {ICON_NAMES.map((name) => (
            <div key={name} className="flex w-20 flex-col items-center gap-2 text-xs text-muted">
              <Icon name={name} className="h-6 w-6 text-ink" />
              {name}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 text-clay-500">
          <Icon name="pin" className="h-4 w-4" />
          <Icon name="pin" className="h-6 w-6" />
          <Icon name="pin" className="h-10 w-10" />
          <span className="text-sm text-muted">same icon, any size, colour from the text</span>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm uppercase tracking-wide text-muted">Cleaner cards</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sampleCleaners.map((cleaner) => (
            <CleanerCard key={cleaner.id} cleaner={cleaner} />
          ))}
        </div>
      </section>
    </div>
  );
}
