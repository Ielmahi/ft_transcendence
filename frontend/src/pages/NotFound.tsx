import { Link } from "react-router";
import { buttonClasses } from "../components/ui/Button";

export function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-24 text-center">
      <p className="font-display text-5xl text-brand-600">404</p>
      <h1 className="font-display text-2xl">This page does not exist</h1>
      <p className="text-muted">
        The address may be wrong, or the page may have been removed.
      </p>
      <Link to="/" className={buttonClasses()}>
        Back to home
      </Link>
    </div>
  );
}
