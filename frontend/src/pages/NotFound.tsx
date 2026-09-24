import { Link } from "react-router";

export function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <p className="font-display text-5xl text-brand-600">404</p>
      <h1 className="font-display text-2xl">This page does not exist</h1>
      <p className="text-muted">
        The address may be wrong, or the page may have been removed.
      </p>
      <Link
        to="/"
        className="inline-flex h-11 items-center rounded-field bg-brand-600 px-5 font-medium text-white hover:bg-brand-700"
      >
        Back to home
      </Link>
    </div>
  );
}
