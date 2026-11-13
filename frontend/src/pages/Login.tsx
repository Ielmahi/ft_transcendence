import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useSearchParams } from "react-router";
import { AuthLayout } from "../components/auth/AuthLayout";
import { GOOGLE_ERRORS, GOOGLE_NEXT_KEY, GoogleButton } from "../components/auth/GoogleButton";
import { Button } from "../components/ui/Button";
import { Divider } from "../components/ui/Divider";
import { Input } from "../components/ui/Input";
import { PasswordInput } from "../components/ui/PasswordInput";
import { useToast } from "../components/ui/Toast";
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
      toast(i18n.t("auth.login.welcome", { name: user.fullName }), "success");
    } catch (error) {
      if (error instanceof ApiError && (error.code === "INVALID_CREDENTIALS" || error.code === "ACCOUNT_DISABLED")) {
        setFormError(t(`errors.${error.code}`));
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
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{t("auth.login.title")}</h1>
      <p className="mt-3 text-muted">
        {t("auth.login.noAccount")}{" "}
        <Link
          to={next === "/" ? "/register" : `/register?next=${encodeURIComponent(next)}`}
          className="-my-2 inline-block rounded-sm py-2 font-semibold text-brand-600 underline-offset-4 hover:text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {t("auth.login.signup")}
        </Link>
      </p>

      <form noValidate onSubmit={onSubmit} className="mt-8 space-y-5">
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

      <Divider label={t("auth.google.or")} className="my-6" />

      <GoogleButton next={next} />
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
  }
}
