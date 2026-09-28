import { Container } from "../components/ui/Container";


export function Privacy() {
  return (
    <Container className="py-12">
      <article className="max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl">Privacy policy</h1>
        <p className="text-sm text-muted">Last updated: 24 September 2026</p>
      </header>

      <section className="space-y-2">
        <h2 className="font-medium">What we collect</h2>
        <p className="text-muted">
          When you create an account we store your name, email address, optional
          phone number, preferred language and, if you upload one, a profile
          photo. Cleaners also store their city, hourly rate and a short bio.
          Bookings store the address of the job, its date, its duration and its
          price. Messages exchanged about a booking are stored so both sides can
          read them later.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Why we collect it</h2>
        <p className="text-muted">
          This data exists only to run the service: showing cleaners to
          customers, letting both sides agree on a booking, exchanging messages
          about it, and publishing reviews once a job is done. We do not sell it
          and we do not use it for advertising.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">How it is protected</h2>
        <p className="text-muted">
          Passwords are hashed with argon2 and are never stored in readable
          form. The site is served over HTTPS. Only the customer and the cleaner
          of a booking can read its messages.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Your rights</h2>
        <p className="text-muted">
          You can edit your profile at any time from the settings page, and ask
          for your account and its data to be deleted. Bookings kept for
          accounting purposes are anonymised rather than removed.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Contact</h2>
        <p className="text-muted">
          Questions about this policy can be sent to contact@m3allem.ma.
        </p>
        </section>
      </article>
    </Container>
  );
}
