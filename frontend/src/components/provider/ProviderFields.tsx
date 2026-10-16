import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { ErrorDetail } from "../../lib/api/errors";
import {
  BIO_MAX,
  RATE_MAX,
  RATE_MIN,
  type City,
  type MyProviderProfile,
  type NewProviderProfile,
} from "../../lib/api/providers";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { Textarea } from "../ui/Textarea";

/* The fields of a cleaner profile (city, hourly rate, bio), with their rules.
   One component for onboarding and Settings, so the two can never ask for
   different things. */

/* What the inputs hold: text, as typed. Turned into numbers only when sent. */
export type ProviderValues = {
  cityId: string;
  hourlyRate: string;
  bio: string;
};

export type ProviderField = keyof ProviderValues;
export type ProviderErrors = Partial<Record<ProviderField, string>>;

export const EMPTY_PROVIDER: ProviderValues = { cityId: "", hourlyRate: "", bio: "" };

export function valuesFrom(profile: MyProviderProfile): ProviderValues {
  return { cityId: profile.cityId, hourlyRate: String(profile.hourlyRate), bio: profile.bio ?? "" };
}

/* What the API receives. An empty bio is sent as null: "no bio". */
export function toApi(values: ProviderValues): NewProviderProfile {
  return { cityId: values.cityId, hourlyRate: Number(values.hourlyRate), bio: values.bio.trim() || null };
}

/* The server's rules, checked here only to answer faster. */
export function validateProvider(values: ProviderValues, t: TFunction): ProviderErrors {
  const errors: ProviderErrors = {};
  if (!values.cityId) errors.cityId = t("errors.REQUIRED");

  const rate = Number(values.hourlyRate);
  if (!values.hourlyRate.trim()) errors.hourlyRate = t("errors.REQUIRED");
  else if (!Number.isFinite(rate) || rate < RATE_MIN || rate > RATE_MAX) {
    errors.hourlyRate = t("errors.RATE_OUT_OF_RANGE", { min: RATE_MIN, max: RATE_MAX });
  }

  if (values.bio.trim().length > BIO_MAX) errors.bio = t("errors.TOO_LONG", { max: BIO_MAX });
  return errors;
}

/* VALIDATION_FAILED details, translated from their code, onto our fields. */
export function errorsFromDetails(details: ErrorDetail[], t: TFunction): ProviderErrors {
  const errors: ProviderErrors = {};
  for (const detail of details) {
    if (detail.field === "cityId" || detail.field === "hourlyRate" || detail.field === "bio") {
      errors[detail.field] = t(`errors.${detail.code}`, {
        ...detail.params,
        defaultValue: t("errors.INVALID_FIELD"),
      });
    }
  }
  return errors;
}

type ProviderFieldsProps = {
  values: ProviderValues;
  errors: ProviderErrors;
  cities: City[];
  onChange: (field: ProviderField, value: string) => void;
  rateHint?: string;
};

export function ProviderFields({ values, errors, cities, onChange, rateHint }: ProviderFieldsProps) {
  const { t } = useTranslation();

  return (
    <>
      <Select
        label={t("provider.city")}
        value={values.cityId}
        error={errors.cityId}
        onChange={(e) => onChange("cityId", e.target.value)}
      >
        <option value="" disabled>
          {t("provider.cityPlaceholder")}
        </option>
        {cities.map((city) => (
          <option key={city.id} value={city.id}>
            {city.name}
          </option>
        ))}
      </Select>

      {/* type="number" brings the numeric keyboard on phones; min/max/step
          match the server's rule. */}
      <Input
        label={t("provider.rate")}
        type="number"
        inputMode="numeric"
        min={RATE_MIN}
        max={RATE_MAX}
        step={1}
        dir="ltr"
        placeholder="60"
        value={values.hourlyRate}
        error={errors.hourlyRate}
        hint={rateHint ?? t("provider.rateHint", { min: RATE_MIN, max: RATE_MAX })}
        onChange={(e) => onChange("hourlyRate", e.target.value)}
      />

      <Textarea
        label={t("provider.bio")}
        dir="auto"
        maxLength={BIO_MAX}
        placeholder={t("provider.bioPlaceholder")}
        value={values.bio}
        error={errors.bio}
        hint={t("provider.bioHint", { count: values.bio.length, max: BIO_MAX })}
        onChange={(e) => onChange("bio", e.target.value)}
      />
    </>
  );
}
