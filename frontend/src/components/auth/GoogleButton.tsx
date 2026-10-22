import { useTranslation } from "react-i18next";
import { USE_FAKE_API } from "../../lib/api/config";

/* "Continue with Google", then an "or" line above the email form.

   A plain link, not a fetch: the browser itself goes to the server, which
   sends it on to Google; Google sends it back to the server, which sets the
   refresh cookie and redirects to /login (or /login?error=CODE). There the
   app finds the session like after any reload. No token ever travels in a
   URL.

   Where the user was heading (?next=) would be lost on the way: it waits in
   sessionStorage, read back by the login page. Hidden with fake data: the
   fake has no Google. */

export const GOOGLE_NEXT_KEY = "m3allem.googleNext";

/* The codes the server may send back in /login?error=. Anything else in the
   URL is ignored, so a crafted link can't put random text on the page. */
export const GOOGLE_ERRORS = [
  "GOOGLE_LOGIN_FAILED",
  "INVALID_GOOGLE_STATE",
  "GOOGLE_ACCOUNT_CONFLICT",
  "GOOGLE_UNAVAILABLE",
  "ACCOUNT_DISABLED",
];

export function GoogleButton({ next, className = "mt-8" }: { next: string; className?: string }) {
  const { t } = useTranslation();
  if (USE_FAKE_API) return null;

  function rememberNext() {
    try {
      sessionStorage.setItem(GOOGLE_NEXT_KEY, next);
    } catch {
      /* storage unavailable: the user lands on the home page instead */
    }
  }

  return (
    <div className={className}>
      <a
        href="/api/v1/auth/google"
        onClick={rememberNext}
        className="flex h-12 w-full items-center justify-center gap-3 rounded-field border border-line bg-surface px-4 font-medium text-ink transition-colors hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        {/* Google's "G", in its own colours (as Google's guidelines ask). */}
        <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
        </svg>
        {t("auth.google.continue")}
      </a>

      <div className="mt-6 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        {t("auth.google.or")}
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
