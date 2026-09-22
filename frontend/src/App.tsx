import { Avatar } from "./components/ui/Avatar";
import { Button } from "./components/ui/Button";
import { Input } from "./components/ui/Input";
import { Rating } from "./components/ui/Rating";
import { StatusPill } from "./components/ui/StatusPill";

/* Temporary showcase page. It exists so every new component can be seen while
   the design system is built, and is replaced by the router later. */

export function App() {
  return (
    <main className="p-10 space-y-8">
      <h1 className="font-display text-4xl">M3allem.ma</h1>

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
    </main>
  );
}
