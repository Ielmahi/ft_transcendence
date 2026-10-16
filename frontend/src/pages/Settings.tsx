import { useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { Icon } from "../components/ui/Icon";
import { Input } from "../components/ui/Input";
import { useToast } from "../components/ui/Toast";
import { LOCALES, type Locale } from "../i18n";
import type { User } from "../lib/api/auth";
import { ApiError } from "../lib/api/errors";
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

/* /settings: edit your own account. Three independent sections, each saved
   on its own, so a failed photo upload never loses a name being typed.
   The cleaner part (city, rate, bio, available) comes with onboarding. */
export function Settings() {
  const { t } = useTranslation();
  const { user } = useAuth();

  /* RequireAuth only lets a logged-in user reach this page. */
  if (!user) return null;

  return (
    <Container className="py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t("settings.title")}</h1>
        <p className="mt-2 text-muted">{t("settings.subtitle")}</p>

        <div className="mt-8 space-y-6">
          <PhotoSection user={user} />
          {/* key: if the saved user changes elsewhere, the form starts again
              from the new values instead of keeping old ones. */}
          <ProfileSection key={`${user.fullName}|${user.phone}`} user={user} />
          <LanguageSection />
        </div>
      </div>
    </Container>
  );
}

function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="rounded-card border border-line bg-surface p-6">
      <h2 id={titleId} className="font-display text-lg font-semibold">
        {title}
      </h2>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/* ---------------- photo ---------------- */

function PhotoSection({ user }: { user: User }) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    /* Emptied, so choosing the same file again still triggers a change. */
    event.target.value = "";
    if (!file) return;
    setError(null);

    /* The server's rules, checked here only to answer before a 5 MB upload. */
    if (!AVATAR_TYPES.includes(file.type)) {
      setError(t("errors.BAD_TYPE"));
      return;
    }
    if (file.size > AVATAR_MAX_MB * 1024 * 1024) {
      setError(t("errors.FILE_TOO_LARGE", { max: AVATAR_MAX_MB }));
      return;
    }

    setUploading(true);
    try {
      const { avatarUrl } = await uploadAvatar(file);
      updateUser({ avatarUrl });
      toast(t("settings.photo.saved"), "success");
    } catch (err) {
      if (err instanceof ApiError && (err.code === "BAD_TYPE" || err.code === "FILE_TOO_LARGE")) {
        setError(t(`errors.${err.code}`, { max: AVATAR_MAX_MB }));
      } else {
        setError(t("settings.failed"));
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
          {/* The real file input is hidden; the visible Button opens it. The
              input stays out of the tab order so the keyboard meets one
              control, not two. */}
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
              {error}
            </p>
          )}
        </div>
      </div>
    </Section>
  );
}

/* ---------------- name and phone ---------------- */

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
  const cleanPhone = normalizePhone(phone) || null;

  /* Only what changed is sent: that is what PATCH means. Nothing changed,
     nothing to save, and the button says so by being disabled. */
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
      /* The new values reach the session; the key on this section then
         starts the form again from them. */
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
          maxLength={FULL_NAME_MAX}
          value={fullName}
          error={errors.fullName}
          onChange={edit("fullName", setFullName)}
        />
        {/* A phone number reads left to right, in Arabic too. */}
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
        {/* readOnly, not disabled: it can still be focused, read aloud and
            copied. Changing the login email needs its own checks. */}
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
          <Button type="submit" disabled={!dirty || saving}>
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

/* ---------------- language ---------------- */

/* Each language in its own words: someone who doesn't read French can still
   find "العربية". */
const LANGUAGE_NAMES: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

function LanguageSection() {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();
  const toast = useToast();

  /* Applied on click, no Save button: the page changing language is the
     confirmation. */
  function onChange(locale: Locale) {
    changeLanguage(locale).catch(() => toast(t("settings.language.failed"), "error"));
  }

  return (
    <Section title={t("settings.language.title")} text={t("settings.language.text")}>
      {/* Real radio buttons drawn as cards, like the role choice on sign up. */}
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
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500",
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
                <span className="ms-auto flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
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
