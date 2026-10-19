import { useEffect, useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Input } from "../components/ui/Input";
import { Rating } from "../components/ui/Rating";
import { Reveal } from "../components/ui/Reveal";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { Textarea } from "../components/ui/Textarea";
import {
  ADDRESS_MAX,
  ADDRESS_MIN,
  MAX_HOURS,
  MIN_HOURS,
  NOTES_MAX,
  createBooking,
} from "../lib/api/bookings";
import { ApiError, isNotFound } from "../lib/api/errors";
import { getProvider, type ProviderProfile } from "../lib/api/providers";
import { formatDateTime } from "../lib/format";

type ProviderState =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "done"; provider: ProviderProfile };

type Field = "address" | "date" | "time" | "hours" | "notes";
type Errors = Partial<Record<Field, string>>;

/* Start times offered: every half hour from 08:00 to 18:00. */
const TIMES = Array.from({ length: 21 }, (_, i) => {
  const minutes = 8 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

/* Customers don't know how long a cleaning takes, so they don't guess: two
   easy questions about the home set the duration. It is also the MINIMUM:
   a client can add hours, never book less than the home needs, so the
   cleaner is always paid for the real work. Payment happens directly after
   the job, for the time actually worked and never below this minimum.
   Rough figures from common practice, to tune with real bookings. */
type HomeSize = "studio" | "rooms2" | "rooms3" | "rooms4" | "house";
type CleaningType = "regular" | "deep";

const HOME_SIZES: HomeSize[] = ["studio", "rooms2", "rooms3", "rooms4", "house"];
const CLEANING_TYPES: CleaningType[] = ["regular", "deep"];

const MINIMUM_HOURS: Record<CleaningType, Record<HomeSize, number>> = {
  regular: { studio: 2, rooms2: 3, rooms3: 4, rooms4: 5, house: 6 },
  deep: { studio: 3, rooms2: 4, rooms3: 6, rooms4: 7, house: 8 },
};

/* Today as YYYY-MM-DD in the user's own timezone. toISOString() would give
   the UTC date, which is already tomorrow after midnight UTC. */
function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/* The API field each server error belongs to, mapped onto our inputs. */
const FIELD_FROM_API: Record<string, Field> = {
  address: "address",
  scheduledAt: "date",
  hours: "hours",
  notes: "notes",
};

export function BookingRequest() {
  const { id = "" } = useParams();
  const { t, i18n } = useTranslation();
  const locale = i18n.language as "fr" | "ar" | "en";

  const [state, setState] = useState<ProviderState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    getProvider(id, locale).then(
      (provider) => current && setState({ status: "done", provider }),
      (error) => current && setState({ status: isNotFound(error) ? "notFound" : "error" }),
    );
    return () => {
      current = false;
    };
  }, [id, locale, attempt]);

  if (state.status === "loading") {
    return (
      <Container className="py-10">
        <div role="status" className="grid gap-8 lg:grid-cols-[1fr_22rem]">
          <span className="sr-only">{t("search.loading")}</span>
          <Skeleton className="h-[30rem] w-full rounded-card" />
          <Skeleton className="h-72 w-full rounded-card" />
        </div>
      </Container>
    );
  }

  if (state.status === "notFound") {
    return (
      <Container className="py-20">
        <EmptyState
          icon="user"
          title={t("profile.notFound.title")}
          message={t("profile.notFound.message")}
          action={
            <Link to="/cleaners" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {t("profile.backToSearch")}
            </Link>
          }
        />
      </Container>
    );
  }

  if (state.status === "error") {
    return (
      <Container className="py-20">
        <EmptyState
          icon="close"
          title={t("search.error.title")}
          message={t("search.error.message")}
          action={
            <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              {t("search.error.retry")}
            </Button>
          }
        />
      </Container>
    );
  }

  if (!state.provider.isAvailable) {
    return (
      <Container className="py-20">
        <EmptyState
          icon="calendar"
          title={t("booking.unavailable.title")}
          message={t("booking.unavailable.message")}
          action={
            <Link to="/cleaners" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {t("profile.backToSearch")}
            </Link>
          }
        />
      </Container>
    );
  }

  return <BookingForm provider={state.provider} />;
}

/* ---------- the form, once the cleaner is known ---------- */

function BookingForm({ provider }: { provider: ProviderProfile }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [address, setAddress] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [homeSize, setHomeSize] = useState<HomeSize>("rooms2");
  const [cleaningType, setCleaningType] = useState<CleaningType>("regular");
  const [hours, setHours] = useState(MINIMUM_HOURS.regular.rooms2);
  const [notes, setNotes] = useState("");

  /* Errors appear only after a first submit attempt, then update live:
     shouting "required" at an empty form before anyone typed is hostile. */
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  /* Not state: derived from the inputs on every render, so it is never stale. */
  const price = hours * provider.hourlyRate;
  const minimum = MINIMUM_HOURS[cleaningType][homeSize];
  const homeLine = `${t(`booking.homeSizes.${homeSize}`)} · ${t(`booking.cleaningTypes.${cleaningType}`)}`;

  /* Answering a question about the home moves the duration to the suggestion;
     the customer can still change it afterwards with − / +. */
  function chooseHome(size: HomeSize) {
    setHomeSize(size);
    setHours(MINIMUM_HOURS[cleaningType][size]);
  }

  function chooseType(type: CleaningType) {
    setCleaningType(type);
    setHours(MINIMUM_HOURS[type][homeSize]);
  }
  const scheduledAt = date && time ? new Date(`${date}T${time}`) : null;

  function validate(): Errors {
    const errors: Errors = {};
    const trimmed = address.trim();
    if (!trimmed) errors.address = t("errors.REQUIRED");
    else if (trimmed.length < ADDRESS_MIN) errors.address = t("errors.ADDRESS_TOO_SHORT", { min: ADDRESS_MIN });

    if (!date) errors.date = t("errors.REQUIRED");
    else if (scheduledAt && scheduledAt.getTime() <= Date.now()) errors.date = t("errors.DATE_IN_PAST");

    if (hours < minimum) {
      errors.hours = t("errors.HOURS_BELOW_MINIMUM", { count: minimum });
    } else if (hours > MAX_HOURS) {
      errors.hours = t("errors.HOURS_OUT_OF_RANGE", { min: MIN_HOURS, max: MAX_HOURS });
    }
    return errors;
  }

  const errors: Errors = submitted ? { ...serverErrors, ...validate() } : serverErrors;

  /* Editing a field clears the server's complaint about it. */
  function edit<T>(field: Field, setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setServerErrors((current) => ({ ...current, [field]: undefined }));
      setFormError(null);
    };
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validate()).length > 0 || !scheduledAt) return;

    setSending(true);
    setFormError(null);
    try {
      const created = await createBooking({
        providerId: provider.id,
        address: address.trim(),
        scheduledAt: scheduledAt.toISOString(),
        hours,
        /* The API has no field for the home, so it travels at the top of the
           notes: the cleaner knows what to expect. */
        notes: [homeLine, notes.trim()].filter(Boolean).join("\n"),
      });
      /* The booking now has its own page. replace: the Back button skips the
         filled form, so the request can't be sent twice by going back. */
      navigate(`/bookings/${created.id}`, { replace: true, state: { justSent: true } });
    } catch (error) {
      /* The agreed contract: VALIDATION_FAILED carries one detail per field,
         shown under its input and translated from its code, never from the
         server's English message. */
      if (error instanceof ApiError && error.code === "VALIDATION_FAILED") {
        const next: Errors = {};
        for (const detail of error.details) {
          const field = FIELD_FROM_API[detail.field];
          if (field) next[field] = t(`errors.${detail.code}`, { ...detail.params, defaultValue: detail.message });
        }
        setServerErrors(next);
      } else if (error instanceof ApiError && error.code === "PROVIDER_UNAVAILABLE") {
        setFormError(t("booking.unavailable.message"));
      } else {
        setFormError(t("booking.sendFailed"));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Container className="py-10">
      <Link
        to={`/cleaners/${provider.id}`}
        className="group inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <Icon name="arrow" className="h-4 w-4 rotate-180" />
        {t("booking.backToProfile")}
      </Link>

      <Reveal>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("booking.title")}
        </h1>
      </Reveal>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        {/* ---------- the form ---------- */}
        <Reveal>
          <form
            noValidate
            onSubmit={onSubmit}
            className="space-y-6 rounded-card border border-line bg-surface p-6"
          >
            <fieldset className="space-y-4">
              <legend className="mb-4 text-sm font-semibold">{t("booking.yourHome")}</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label={t("booking.homeSize")}
                  value={homeSize}
                  onChange={(e) => chooseHome(e.target.value as HomeSize)}
                >
                  {HOME_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {t(`booking.homeSizes.${size}`)}
                    </option>
                  ))}
                </Select>
                <Select
                  label={t("booking.cleaningType")}
                  value={cleaningType}
                  onChange={(e) => chooseType(e.target.value as CleaningType)}
                >
                  {CLEANING_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`booking.cleaningTypes.${type}`)}
                    </option>
                  ))}
                </Select>
              </div>
            </fieldset>

            <Input
              label={t("booking.address")}
              placeholder={t("booking.addressPlaceholder")}
              autoComplete="street-address"
              maxLength={ADDRESS_MAX}
              value={address}
              error={errors.address}
              onChange={(e) => edit("address", setAddress)(e.target.value)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("booking.date")}
                type="date"
                min={todayLocal()}
                value={date}
                error={errors.date}
                onChange={(e) => edit("date", setDate)(e.target.value)}
              />
              <Select
                label={t("booking.time")}
                value={time}
                onChange={(e) => edit("time", setTime)(e.target.value)}
              >
                {TIMES.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </Select>
            </div>

            <HoursStepper
              value={hours}
              minimum={minimum}
              error={errors.hours}
              onChange={edit("hours", setHours)}
            />

            <Textarea
              label={t("booking.notes")}
              placeholder={t("booking.notesPlaceholder")}
              maxLength={NOTES_MAX}
              value={notes}
              hint={t("booking.notesHint", { count: NOTES_MAX - notes.length })}
              onChange={(e) => edit("notes", setNotes)(e.target.value)}
            />

            {formError && (
              <p role="alert" className="rounded-field border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
                {formError}
              </p>
            )}

            <Button type="submit" size="lg" fullWidth disabled={sending}>
              {sending ? t("booking.sending") : t("booking.send")}
              {!sending && <Icon name="arrow" className="h-5 w-5" />}
            </Button>
          </form>
        </Reveal>

        {/* ---------- the summary, following the scroll ---------- */}
        <aside className="h-fit lg:sticky lg:top-24">
          <Reveal delay={0.1}>
            <div className="rounded-card border border-line bg-surface p-6 shadow-xl shadow-brand-500/5">
              <div className="flex items-center gap-3">
                <Avatar name={provider.fullName} src={provider.avatarUrl} size="md" />
                <div className="min-w-0">
                  <p dir="auto" className="font-semibold">
                    {provider.fullName}
                  </p>
                  <p className="flex items-center gap-1 text-sm text-muted">
                    <Icon name="pin" className="h-4 w-4" />
                    <span dir="auto">{provider.city}</span>
                  </p>
                </div>
              </div>
              <div className="mt-3">
                <Rating value={provider.ratingAvg} count={provider.reviewCount} size="sm" />
              </div>

              <dl className="mt-6 space-y-3 border-t border-line pt-6 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{t("booking.when")}</dt>
                  <dd className="text-end">
                    {scheduledAt ? formatDateTime(scheduledAt.toISOString(), i18n.language) : "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{t("booking.home")}</dt>
                  <dd className="text-end">{homeLine}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{t("booking.rate")}</dt>
                  <dd>
                    {provider.hourlyRate} {t("common.perHour")} × {t("booking.hoursCount", { count: hours })}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                  <dt className="font-medium">{t("booking.estimatedTotal")}</dt>
                  {/* Announced to screen readers when the hours change. */}
                  <dd aria-live="polite" className="text-2xl font-semibold tracking-tight">
                    {price} MAD
                  </dd>
                </div>
              </dl>

              <p className="mt-4 text-xs text-muted">{t("booking.priceNote")}</p>
              <p className="mt-2 flex gap-1.5 text-xs text-muted">
                <Icon name="chat" className="h-4 w-4 shrink-0" />
                {t("booking.longerNote")}
              </p>
            </div>
          </Reveal>
        </aside>
      </div>
    </Container>
  );
}

/* ---------- the hours picker: − 3 + ---------- */

function HoursStepper({
  value,
  minimum,
  error,
  onChange,
}: {
  value: number;
  minimum: number;
  error?: string;
  onChange: (value: number) => void;
}) {
  const { t } = useTranslation();
  const labelId = useId();
  const step = "flex h-11 w-11 items-center justify-center rounded-field border border-line text-lg hover:bg-sand disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

  return (
    <div className="space-y-1">
      <span id={labelId} className="text-sm font-medium text-ink">
        {t("booking.duration")}
      </span>
      <div role="group" aria-labelledby={labelId} className="flex items-center gap-3">
        <button
          type="button"
          className={step}
          /* Stops at the home's minimum, not at 1 hour. */
          disabled={value <= minimum}
          onClick={() => onChange(value - 1)}
          aria-label={t("booking.lessHours")}
        >
          −
        </button>
        <output aria-live="polite" className="min-w-16 text-center text-lg font-semibold">
          {t("booking.hoursCount", { count: value })}
        </output>
        <button
          type="button"
          className={step}
          disabled={value >= MAX_HOURS}
          onClick={() => onChange(value + 1)}
          aria-label={t("booking.moreHours")}
        >
          +
        </button>
      </div>
      {error ? (
        <span className="block text-sm text-danger">{error}</span>
      ) : (
        <span className="text-sm text-muted">
          {t("booking.minimumHint", { count: minimum })}
          {value > minimum && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => onChange(minimum)}
                className="font-medium text-brand-600 underline underline-offset-2 hover:text-brand-700"
              >
                {t("booking.backToMinimum")}
              </button>
            </>
          )}
        </span>
      )}
    </div>
  );
}
