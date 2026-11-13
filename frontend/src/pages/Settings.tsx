import { useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  ProviderFields,
  errorsFromDetails,
  toApi,
  validateProvider,
  valuesFrom,
  type ProviderErrors,
  type ProviderField,
  type ProviderValues,
} from "../components/provider/ProviderFields";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { Icon } from "../components/ui/Icon";
import { Input } from "../components/ui/Input";
import { useToast } from "../components/ui/Toast";
import { LOCALES, type Locale } from "../i18n";
import type { User } from "../lib/api/auth";
import { ApiError } from "../lib/api/errors";
import { updateMyProvider, type MyProviderProfile, type ProviderPatch } from "../lib/api/providers";
import {
  AVATAR_MAX_MB,
  AVATAR_TYPES,
  FULL_NAME_MAX,
  PHONE_PATTERN,
  normalizePhone,
  updateMe,
  uploadAvatar,
  type ProfilePatch,
} from "../lib/api/users";
import { useAuth } from "../lib/auth/AuthProvider";
import { useChangeLanguage } from "../lib/hooks/useChangeLanguage";
import { useCities } from "../lib/hooks/useCities";
import { usePageTitle } from "../lib/hooks/usePageTitle";

export function Settings() {
  const { t } = useTranslation();
  const { user } = useAuth();
  usePageTitle(t("settings.title"));

  if (!user) return null;

  return (
    <Container className="py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t("settings.title")}</h1>
        <p className="mt-2 text-muted">{t("settings.subtitle")}</p>

        <div className="mt-8 space-y-6">
          <PhotoSection user={user} />
          <ProfileSection key={`${user.fullName}|${user.phone}`} user={user} />
          {user.role === "provider" && <CleanerSection />}
          <LanguageSection />
        </div>
      </div>
    </Container>
  );
}

function Section({ id, title, text, children }: { id?: string; title: string; text?: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section id={id} aria-labelledby={titleId} className="scroll-mt-24 rounded-card border border-line bg-surface p-6">
      <h2 id={titleId} className="font-display text-lg font-semibold">
        {title}
      </h2>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function PhotoSection({ user }: { user: User }) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);

    if (!AVATAR_TYPES.includes(file.type)) {
      setError("errors.BAD_TYPE");
      return;
    }
    if (file.size > AVATAR_MAX_MB * 1024 * 1024) {
      setError("errors.FILE_TOO_LARGE");
      return;
    }

    setUploading(true);
    try {
      const { avatarUrl } = await uploadAvatar(file);
      updateUser({ avatarUrl });
      toast(t("settings.photo.saved"), "success");
    } catch (err) {
      if (err instanceof ApiError && (err.code === "BAD_TYPE" || err.code === "FILE_TOO_LARGE")) {
        setError(`errors.${err.code}`);
      } else {
        setError("settings.failed");
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <Section title={t("settings.photo.title")} text={t("settings.photo.text")}>
      <div className="flex items-center gap-5">
        <Avatar name={user.fullName} src={user.avatarUrl} size="lg" />
        <div>
          <input
            ref={fileRef}
            type="file"
            accept={AVATAR_TYPES.join(",")}
            onChange={onFile}
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
          />
          <Button variant="secondary" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? t("settings.photo.uploading") : t("settings.photo.change")}
          </Button>
          <p className="mt-2 text-sm text-muted">{t("settings.photo.hint", { max: AVATAR_MAX_MB })}</p>
          {error && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {t(error, { max: AVATAR_MAX_MB })}
            </p>
          )}
        </div>
      </div>
    </Section>
  );
}

type Field = "fullName" | "phone";
type Errors = Partial<Record<Field, string>>;

function ProfileSection({ user }: { user: User }) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const cleanName = fullName.trim();
  const nameTooLong = cleanName.length > FULL_NAME_MAX;
  const cleanPhone = normalizePhone(phone) || null;

  const patch: ProfilePatch = {};
  if (cleanName !== user.fullName) patch.fullName = cleanName;
  if (cleanPhone !== user.phone) patch.phone = cleanPhone;
  const dirty = Object.keys(patch).length > 0;

  function validate(): Errors {
    const errors: Errors = {};
    if (!cleanName) errors.fullName = t("errors.REQUIRED");
    else if (cleanName.length > FULL_NAME_MAX) errors.fullName = t("errors.TOO_LONG", { max: FULL_NAME_MAX });
    if (cleanPhone && !PHONE_PATTERN.test(cleanPhone)) errors.phone = t("errors.PHONE_INVALID");
    return errors;
  }

  const errors: Errors = submitted ? { ...serverErrors, ...validate() } : serverErrors;

  function edit(field: Field, setter: (value: string) => void) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      setter(event.target.value);
      setServerErrors((current) => ({ ...current, [field]: undefined }));
      setFormError(null);
    };
  }

  function discard() {
    setFullName(user.fullName);
    setPhone(user.phone ?? "");
    setSubmitted(false);
    setServerErrors({});
    setFormError(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validate()).length > 0 || !dirty) return;

    setSaving(true);
    setFormError(null);
    try {
      const { user: saved } = await updateMe(patch);
      updateUser({ fullName: saved.fullName, phone: saved.phone });
      toast(t("settings.profile.saved"), "success");
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION_FAILED" && error.details.length > 0) {
        const next: Errors = {};
        for (const detail of error.details) {
          if (detail.field === "fullName" || detail.field === "phone") {
            next[detail.field] = t(`errors.${detail.code}`, {
              ...detail.params,
              defaultValue: t("errors.INVALID_FIELD"),
            });
          }
        }
        setServerErrors(next);
      } else {
        setFormError(t("settings.failed"));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title={t("settings.profile.title")}>
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        <Input
          label={t("settings.profile.fullName")}
          autoComplete="name"
          value={fullName}
          error={errors.fullName ?? (nameTooLong ? t("errors.TOO_LONG", { max: FULL_NAME_MAX }) : undefined)}
          onChange={edit("fullName", setFullName)}
        />
        <Input
          label={t("settings.profile.phone")}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          placeholder="06 12 34 56 78"
          value={phone}
          error={errors.phone}
          hint={t("settings.profile.phoneHint")}
          onChange={edit("phone", setPhone)}
        />
        <Input
          label={t("auth.email")}
          type="email"
          dir="ltr"
          value={user.email}
          readOnly
          hint={t("settings.profile.emailHint")}
        />

        {formError && (
          <p role="alert" className="rounded-field border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!dirty || saving || nameTooLong}>
            {saving ? t("settings.saving") : t("settings.save")}
          </Button>
          {dirty && !saving && (
            <Button type="button" variant="ghost" onClick={discard}>
              {t("settings.discard")}
            </Button>
          )}
        </div>
      </form>
    </Section>
  );
}

function CleanerSection() {
  const { t } = useTranslation();
  const { providerProfile } = useAuth();

  if (!providerProfile) {
    return (
      <Section id="availability" title={t("settings.cleaner.title")} text={t("settings.cleaner.missing")}>
        <Link to="/onboarding" className={buttonClasses({ size: "sm" })}>
          {t("settings.cleaner.setUp")}
        </Link>
      </Section>
    );
  }

  return <CleanerForm key={JSON.stringify(providerProfile)} profile={providerProfile} />;
}

function CleanerForm({ profile }: { profile: MyProviderProfile }) {
  const { t } = useTranslation();
  const { setProviderProfile } = useAuth();
  const toast = useToast();
  const cities = useCities();

  const [values, setValues] = useState<ProviderValues>(() => valuesFrom(profile));
  const [available, setAvailable] = useState(profile.isAvailable);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<ProviderErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const next = toApi(values);
  const patch: ProviderPatch = {};
  if (next.cityId !== profile.cityId) patch.cityId = next.cityId;
  if (next.hourlyRate !== profile.hourlyRate) patch.hourlyRate = next.hourlyRate;
  if (next.bio !== profile.bio) patch.bio = next.bio;
  if (available !== profile.isAvailable) patch.isAvailable = available;
  const dirty = Object.keys(patch).length > 0;

  const errors: ProviderErrors = submitted ? { ...serverErrors, ...validateProvider(values, t) } : serverErrors;

  function onChange(field: ProviderField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function discard() {
    setValues(valuesFrom(profile));
    setAvailable(profile.isAvailable);
    setSubmitted(false);
    setServerErrors({});
    setFormError(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateProvider(values, t)).length > 0 || !dirty) return;

    setSaving(true);
    setFormError(null);
    try {
      const { providerProfile: saved } = await updateMyProvider(patch);
      setProviderProfile(saved);
      toast(t("settings.cleaner.saved"), "success");
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION_FAILED") {
        setServerErrors(errorsFromDetails(error.details, t));
      } else {
        setFormError(t("settings.failed"));
      }
      setSaving(false);
    }
  }

  return (
    <Section id="availability" title={t("settings.cleaner.title")} text={t("settings.cleaner.text")}>
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-card border border-line p-4">
          <span>
            <span className="block font-medium">{t("settings.cleaner.available")}</span>
            <span className="mt-0.5 block text-sm text-muted">
              {available ? t("settings.cleaner.availableOn") : t("settings.cleaner.availableOff")}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={available}
            onChange={(e) => {
              setAvailable(e.target.checked);
              setFormError(null);
            }}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={[
              "relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line transition-colors",
              "peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-focus",
              "after:absolute after:start-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-soft after:transition-transform",
              "peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5",
            ].join(" ")}
          />
        </label>

        <ProviderFields
          values={values}
          errors={errors}
          cities={cities}
          onChange={onChange}
          rateHint={t("settings.cleaner.rateHint")}
        />

        {formError && (
          <p role="alert" className="rounded-field border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!dirty || saving}>
            {saving ? t("settings.saving") : t("settings.save")}
          </Button>
          {dirty && !saving && (
            <Button type="button" variant="ghost" onClick={discard}>
              {t("settings.discard")}
            </Button>
          )}
          <Link
            to={`/cleaners/${profile.id}`}
            className="ms-auto text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            {t("settings.cleaner.viewPublic")}
          </Link>
        </div>
      </form>
    </Section>
  );
}

const LANGUAGE_NAMES: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

function LanguageSection() {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();
  const toast = useToast();

  function onChange(locale: Locale) {
    changeLanguage(locale).catch(() => toast(t("settings.language.failed"), "error"));
  }

  return (
    <Section title={t("settings.language.title")} text={t("settings.language.text")}>
      <fieldset>
        <legend className="sr-only">{t("settings.language.title")}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {LOCALES.map((locale) => (
            <label
              key={locale}
              lang={locale}
              className={[
                "relative flex cursor-pointer items-center rounded-card border px-4 py-3 transition-colors",
                "has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus",
                i18n.language === locale ? "" : "border-line hover:bg-sand",
              ].join(" ")}
            >
              <input
                type="radio"
                name="locale"
                value={locale}
                checked={i18n.language === locale}
                onChange={() => onChange(locale)}
                className="sr-only"
              />
              <span className="font-medium">{LANGUAGE_NAMES[locale]}</span>
              {i18n.language === locale && (
                <span className="ms-auto flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-on-brand">
                  <Icon name="check" className="h-3.5 w-3.5" />
                </span>
              )}
            </label>
          ))}
        </div>
      </fieldset>
    </Section>
  );
}
