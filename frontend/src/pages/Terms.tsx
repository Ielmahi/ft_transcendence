import { Container } from "../components/ui/Container";


export function Terms() {
  return (
    <Container className="py-12">
      <article className="max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl">Terms of service</h1>
        <p className="text-sm text-muted">Last updated: 24 September 2026</p>
      </header>

      <section className="space-y-2">
        <h2 className="font-medium">What M3allem.ma is</h2>
        <p className="text-muted">
          M3allem.ma connects customers who need house cleaning with independent
          cleaners. We are not the employer of the cleaners and we do not
          perform the work ourselves.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Accounts</h2>
        <p className="text-muted">
          You must give accurate information and keep your password private. One
          account per person. An account that is used to harass others or to
          post false information can be suspended.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Bookings and price</h2>
        <p className="text-muted">
          The price of a booking is the number of hours multiplied by the
          cleaner&apos;s hourly rate at the moment the request is sent. A later
          change of rate does not affect bookings already made. A cleaner may
          accept or decline a request. Either side may cancel while the booking
          is still requested or accepted.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Payment</h2>
        <p className="text-muted">
          Payment is arranged directly between the customer and the cleaner.
          M3allem.ma does not process payments and does not take a commission.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Reviews and messages</h2>
        <p className="text-muted">
          A customer can review a booking once it is completed. Reviews must
          describe the service honestly. Messages are limited to the booking
          they belong to. Abusive content can be removed and the account
          suspended.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Responsibility</h2>
        <p className="text-muted">
          Cleaners are responsible for the work they deliver, and customers for
          the accuracy of the address and the conditions on site. M3allem.ma is
          responsible for keeping the service available and the data safe.
        </p>
        </section>
      </article>
    </Container>
  );
}
