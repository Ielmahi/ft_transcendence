import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useSearchParams } from "react-router";
import { AuthLayout } from "../components/auth/AuthLayout";
import { GOOGLE_ERRORS, GOOGLE_NEXT_KEY, GoogleButton } from "../components/auth/GoogleButton";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { PasswordInput } from "../components/ui/PasswordInput";
import { useToast } from "../components/ui/Toast";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../lib/api/auth";
import { USE_FAKE_API } from "../lib/api/config";
import { ApiError } from "../lib/api/errors";
import i18n from "../i18n";
import { useAuth } from "../lib/auth/AuthProvider";
import { safeNext } from "../lib/auth/safeNext";
import { usePageTitle } from "../lib/hooks/usePageTitle";

type Errors = { email?: string; password?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Login() {
  const { t } = useTranslation();
  const auth = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  /* Back from Google, ?next= is gone: it waited in sessionStorage. Read once,
     then forgotten, so a later login doesn't jump to an old page. */
  const [next] = useState(() => safeNext(params.get("next") ?? googleNext()));
  useEffect(() => forgetGoogleNext(), []);
  const googleError = params.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(() =>
    googleError && GOOGLE_ERRORS.includes(googleError) ? t(`errors.${googleError}`) : null,
  );
  usePageTitle(t("auth.login.title"));

  /* Already logged in (or just did): go where the user was heading. */
  /* A cleaner who never finished onboarding finishes it first. */
  if (auth.status === "user") return <Navigate to={auth.needsOnboarding ? "/onboarding" : next} replace />;

  function validate(): Errors {
    const errors: Errors = {};
    if (!email.trim()) errors.email = t("errors.REQUIRED");
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = t("errors.EMAIL_INVALID");
    if (!password) errors.password = t("errors.REQUIRED");
    return errors;
  }

  const errors = submitted ? validate() : {};

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validate()).length > 0) return;

    setSending(true);
    setFormError(null);
    try {
      const user = await auth.login(email.trim(), password);
      /* i18n.t, not t: login may have just switched to the account's
         language, and t still speaks the old one. */
      toast(i18n.t("auth.login.welcome", { name: user.fullName }), "success");
    } catch (error) {
      /* One message for "unknown email" and "wrong password", on purpose: the
         server doesn't say which, so the form can't reveal who has an account. */
      if (error instanceof ApiError && (error.code === "INVALID_CREDENTIALS" || error.code === "ACCOUNT_DISABLED")) {
        setFormError(t(`errors.${error.code}`));
        /* The password is emptied for a new try; validation waits for the
           next submit, so the empty field isn't flagged "required" as a
           second error under the real one. */
        setPassword("");
        setSubmitted(false);
      } else {
        setFormError(t("auth.failed"));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t("auth.login.title")}</h1>
      <p className="mt-2 text-muted">{t("auth.login.subtitle")}</p>

      <GoogleButton next={next} />

      <form noValidate onSubmit={onSubmit} className="mt-6 space-y-5">
        <Input
          label={t("auth.email")}
          type="email"
          autoComplete="email"
          placeholder={t("auth.emailPlaceholder")}
          value={email}
          error={errors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFormError(null);
          }}
        />
        {/* autoComplete="current-password" lets password managers fill it in. */}
        <PasswordInput
          label={t("auth.password")}
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setFormError(null);
          }}
        />

        {formError && (
          <p role="alert" className="rounded-field border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        )}

        <Button type="submit" size="lg" fullWidth disabled={sending}>
          {sending ? t("auth.login.sending") : t("auth.login.submit")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {t("auth.login.noAccount")}{" "}
        <Link
          to={next === "/" ? "/register" : `/register?next=${encodeURIComponent(next)}`}
          className="font-medium text-brand-600 hover:text-brand-700"
        >
          {t("auth.login.signup")}
        </Link>
      </p>

      {/* Fake data only (VITE_USE_FAKE_API=true): the two demo accounts exist
          in the in-browser fake, not on the real server. */}
      {USE_FAKE_API && (
        <div className="mt-10 rounded-card border border-dashed border-line p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("auth.demo.title")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.id}
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEmail(account.email);
                  setPassword(DEMO_PASSWORD);
                  setFormError(null);
                }}
              >
                {t(`auth.demo.${account.role}`)}
              </Button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}

function googleNext(): string | null {
  try {
    return sessionStorage.getItem(GOOGLE_NEXT_KEY);
  } catch {
    return null;
  }
}

function forgetGoogleNext(): void {
  try {
    sessionStorage.removeItem(GOOGLE_NEXT_KEY);
  } catch {
    /* nothing to forget */
  }
}
