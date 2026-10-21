import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { CleanerCard } from "../components/provider/CleanerCard";
import {
  EMPTY_PROVIDER,
  ProviderFields,
  errorsFromDetails,
  toApi,
  validateProvider,
  type ProviderErrors,
  type ProviderField,
  type ProviderValues,
} from "../components/provider/ProviderFields";
import { Button } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { useToast } from "../components/ui/Toast";
import { ApiError } from "../lib/api/errors";
import { createMyProvider, getMyProvider, type MyProviderProfile } from "../lib/api/providers";
import { useAuth } from "../lib/auth/AuthProvider";
import { useCities } from "../lib/hooks/useCities";
import { usePageTitle } from "../lib/hooks/usePageTitle";

/* /onboarding: right after a cleaner signs up, one short form creates the
   profile clients search for. Next to it, the card exactly as it will appear
   in search, updated as they type. No approval step: the profile is live as
   soon as it's sent. */
export function Onboarding() {
  const { t } = useTranslation();
  const { user, providerProfile, setProviderProfile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const cities = useCities();

  const [values, setValues] = useState<ProviderValues>(EMPTY_PROVIDER);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<ProviderErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  usePageTitle(t("onboarding.title"));

  /* Already done (Back button, old link): nothing to set up. */
  if (providerProfile && !sending) return <Navigate to="/settings" replace />;
  /* RequireAuth role="provider" only lets a cleaner account reach this page. */
  if (!user) return null;

  const errors: ProviderErrors = submitted ? { ...serverErrors, ...validateProvider(values, t) } : serverErrors;

  function onChange(field: ProviderField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  /* The new profile goes into the session, then to its public page: the
     cleaner sees what clients will see. */
  function finish(profile: MyProviderProfile) {
    setProviderProfile(profile);
    navigate(`/cleaners/${profile.id}`, { replace: true });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateProvider(values, t)).length > 0) return;

    setSending(true);
    setFormError(null);
    try {
      const { providerProfile: created } = await createMyProvider(toApi(values));
      toast(t("onboarding.live"), "success");
      finish(created);
    } catch (error) {
      if (error instanceof ApiError && error.code === "ALREADY_PROVIDER") {
        /* Sent twice (two tabs, double click): the profile exists, use it. */
        const existing = await getMyProvider().catch(() => null);
        if (existing) return finish(existing.providerProfile);
      }
      if (error instanceof ApiError && error.code === "VALIDATION_FAILED") {
        setServerErrors(errorsFromDetails(error.details, t));
      } else {
        setFormError(t("onboarding.failed"));
      }
      setSending(false);
    }
  }

  const rate = Number(values.hourlyRate);
  const preview = {
    id: "preview",
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    city: cities.find((c) => c.id === values.cityId)?.name ?? t("onboarding.previewCity"),
    hourlyRate: Number.isFinite(rate) ? rate : 0,
    ratingAvg: 0,
    reviewCount: 0,
    bio: values.bio.trim() || null,
    isAvailable: true,
  };

  return (
    <Container className="py-10 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-brand-600">{t("onboarding.step")}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{t("onboarding.title")}</h1>
          <p className="mt-2 text-muted">{t("onboarding.subtitle")}</p>

          <form noValidate onSubmit={onSubmit} className="mt-8 space-y-5">
            <ProviderFields values={values} errors={errors} cities={cities} onChange={onChange} />

            {formError && (
              <p role="alert" className="rounded-field border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
                {formError}
              </p>
            )}

            <Button type="submit" size="lg" fullWidth disabled={sending}>
              {sending ? t("onboarding.sending") : t("onboarding.submit")}
            </Button>
            <p className="text-center text-sm text-muted">{t("onboarding.later")}</p>
          </form>
        </div>

        {/* A picture of the result, not a control: inert takes it out of the
            tab order and away from clicks and screen readers. */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-sm font-medium text-muted">{t("onboarding.preview")}</p>
          <div inert>
            <CleanerCard cleaner={preview} />
          </div>
        </aside>
      </div>
    </Container>
  );
}
