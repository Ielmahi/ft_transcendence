import { useState, type FormEvent } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, Navigate, useSearchParams } from "react-router";
import { AuthLayout } from "../components/auth/AuthLayout";
import { GoogleButton } from "../components/auth/GoogleButton";
import { Button } from "../components/ui/Button";
import { Icon, type IconName } from "../components/ui/Icon";
import { Input } from "../components/ui/Input";
import { PasswordInput } from "../components/ui/PasswordInput";
import { useToast } from "../components/ui/Toast";
import { EMAIL_MAX, PASSWORD_MAX, PASSWORD_MIN, type Locale, type Role } from "../lib/api/auth";
import { ApiError } from "../lib/api/errors";
import { FULL_NAME_MAX } from "../lib/api/users";
import i18n from "../i18n";
import { useAuth } from "../lib/auth/AuthProvider";
import { safeNext } from "../lib/auth/safeNext";
import { usePageTitle } from "../lib/hooks/usePageTitle";

type Field = "fullName" | "email" | "password";
type Errors = Partial<Record<Field, string>>;

const ROLES: { role: Role; icon: IconName }[] = [
  { role: "customer", icon: "search" },
  { role: "provider", icon: "calendar" },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initialRole(value: string | null): Role {
  return value === "provider" ? "provider" : "customer";
}

export function Register() {
  const { t, i18n } = useTranslation();
  const auth = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));

  const [role, setRole] = useState<Role>(() => initialRole(params.get("role")));
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  usePageTitle(t("auth.register.title"));

  if (auth.status === "user") return <Navigate to={auth.needsOnboarding ? "/onboarding" : next} replace />;

  function validate(): Errors {
    const errors: Errors = {};
    if (!fullName.trim()) errors.fullName = t("errors.REQUIRED");
    else if (fullName.trim().length > FULL_NAME_MAX) errors.fullName = t("errors.TOO_LONG", { max: FULL_NAME_MAX });
    if (!email.trim()) errors.email = t("errors.REQUIRED");
    else if (email.trim().length > EMAIL_MAX) errors.email = t("errors.TOO_LONG", { max: EMAIL_MAX });
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = t("errors.EMAIL_INVALID");
    if (!password) errors.password = t("errors.REQUIRED");
    else if (password.length < PASSWORD_MIN) errors.password = t("errors.PASSWORD_TOO_SHORT", { min: PASSWORD_MIN });
    else if (password.length > PASSWORD_MAX) errors.password = t("errors.PASSWORD_TOO_LONG", { max: PASSWORD_MAX });
    return errors;
  }

  const errors: Errors = submitted ? { ...serverErrors, ...validate() } : serverErrors;
  const nameTooLong = fullName.trim().length > FULL_NAME_MAX;
  const emailTooLong = email.trim().length > EMAIL_MAX;

  function edit(field: Field, setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setServerErrors((current) => ({ ...current, [field]: undefined }));
      setFormError(null);
    };
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validate()).length > 0) return;

    setSending(true);
    setFormError(null);
    try {
      const user = await auth.register({
        role,
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        locale: i18n.language as Locale,
      });
      toast(i18n.t("auth.register.welcome", { name: user.fullName }), "success");
    } catch (error) {
      if (error instanceof ApiError && error.code === "INVALID_REGISTRATION" && error.details.length > 0) {
        const next: Errors = {};
        for (const detail of error.details) {
          if (detail.field === "fullName" || detail.field === "email" || detail.field === "password") {
            next[detail.field] = t(`errors.${detail.code}`, {
              min: PASSWORD_MIN,
              max: PASSWORD_MAX,
              defaultValue: detail.message,
            });
          }
        }
        setServerErrors(next);
      } else {
        setFormError(t("auth.failed"));
      }
    } finally {
      setSending(false);
    }
  }

  const longEnough = password.length >= PASSWORD_MIN;

  return (
    <AuthLayout>
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t("auth.register.title")}</h1>
      <p className="mt-2 text-muted">{t("auth.register.subtitle")}</p>

      <form noValidate onSubmit={onSubmit} className="mt-8 space-y-5">
        <fieldset>
          <legend className="text-sm font-medium text-ink">{t("auth.register.roleLegend")}</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {ROLES.map(({ role: value, icon }) => (
              <label
                key={value}
                className={[
                  "relative flex cursor-pointer flex-col gap-1 rounded-card border p-4 transition-colors",
                  "has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50",
                  "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500",
                  role === value ? "" : "border-line hover:bg-sand",
                ].join(" ")}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />
                <Icon name={icon} className="h-5 w-5 text-brand-600" />
                <span className="mt-1 font-medium">{t(`auth.register.roles.${value}.title`)}</span>
                <span className="text-xs text-muted">{t(`auth.register.roles.${value}.text`)}</span>
                {role === value && (
                  <span className="absolute end-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Icon name="check" className="h-3.5 w-3.5" />
                  </span>
                )}
              </label>
            ))}
          </div>
        </fieldset>

        <GoogleButton next={next} role={role} className="" />

        <Input
          label={t("auth.register.fullName")}
          autoComplete="name"
          value={fullName}
          error={errors.fullName ?? (nameTooLong ? t("errors.TOO_LONG", { max: FULL_NAME_MAX }) : undefined)}
          onChange={(e) => edit("fullName", setFullName)(e.target.value)}
        />
        <Input
          label={t("auth.email")}
          type="email"
          autoComplete="email"
          placeholder={t("auth.emailPlaceholder")}
          value={email}
          error={errors.email ?? (emailTooLong ? t("errors.TOO_LONG", { max: EMAIL_MAX }) : undefined)}
          onChange={(e) => edit("email", setEmail)(e.target.value)}
        />
        <PasswordInput
          label={t("auth.password")}
          autoComplete="new-password"
          maxLength={PASSWORD_MAX}
          value={password}
          error={errors.password}
          onChange={(e) => edit("password", setPassword)(e.target.value)}
          hint={
            <span className={`flex items-center gap-1.5 ${longEnough ? "text-ok" : ""}`}>
              <Icon name={longEnough ? "check" : "clock"} className="h-4 w-4" />
              {t("auth.register.passwordRule", { min: PASSWORD_MIN })}
            </span>
          }
        />

        {formError && (
          <p role="alert" className="rounded-field border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        )}

        <Button type="submit" size="lg" fullWidth disabled={sending || nameTooLong || emailTooLong}>
          {sending ? t("auth.register.sending") : t("auth.register.submit")}
        </Button>

        <p className="text-center text-xs text-muted">
          <Trans
            i18nKey="auth.register.consent"
            components={{
              terms: <Link to="/terms" className="underline hover:text-ink" />,
              privacy: <Link to="/privacy" className="underline hover:text-ink" />,
            }}
          />
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {t("auth.register.hasAccount")}{" "}
        <Link
          to={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`}
          className="font-medium text-brand-600 hover:text-brand-700"
        >
          {t("auth.register.login")}
        </Link>
      </p>
    </AuthLayout>
  );
}
