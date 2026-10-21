import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { StarPicker } from "../components/ui/StarPicker";
import { Textarea } from "../components/ui/Textarea";
import { useToast } from "../components/ui/Toast";
import { getBooking, type BookingDetail } from "../lib/api/bookings";
import { ApiError, isNotFound } from "../lib/api/errors";
import { COMMENT_MAX, createReview } from "../lib/api/reviews";
import { formatDate } from "../lib/format";
import { usePageTitle } from "../lib/hooks/usePageTitle";

type State =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "done"; detail: BookingDetail };

type Errors = { rating?: string; comment?: string };

/* /bookings/:id/review: the client rates a finished job, once. Coming back a
   second time (old link, Back button) shows a calm message, not an error. */
export function LeaveReview() {
  const { id = "" } = useParams();
  const { t, i18n } = useTranslation();
  const locale = i18n.language as "fr" | "ar" | "en";
  const navigate = useNavigate();
  const toast = useToast();

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  usePageTitle(t("review.pageTitle"));

  useEffect(() => {
    let current = true;
    getBooking(id, locale).then(
      (detail) => current && setState({ status: "done", detail }),
      (error) => current && setState({ status: isNotFound(error) ? "notFound" : "error" }),
    );
    return () => {
      current = false;
    };
  }, [id, locale, attempt]);

  if (state.status === "loading") {
    return (
      <Container className="py-10">
        <div role="status" className="mx-auto max-w-xl space-y-6">
          <span className="sr-only">{t("search.loading")}</span>
          <Skeleton className="h-16 w-full rounded-card" />
          <Skeleton className="h-72 w-full rounded-card" />
        </div>
      </Container>
    );
  }

  if (state.status === "notFound") {
    return (
      <Container className="py-20">
        <EmptyState
          icon="calendar"
          title={t("bookingDetail.notFound.title")}
          message={t("bookingDetail.notFound.message")}
          action={
            <Link to="/dashboard" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {t("nav.myBookings")}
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

  const { booking, review } = state.detail;
  const name = booking.provider.fullName;
  const back = (
    <Link to={`/bookings/${id}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
      {t("review.backToBooking")}
    </Link>
  );

  /* Already reviewed, or not finished: nothing to fill in. */
  if (review || booking.status !== "completed") {
    return (
      <Container className="py-20">
        <EmptyState
          icon={review ? "check" : "clock"}
          title={t(review ? "review.already.title" : "review.notYet.title")}
          message={t(review ? "review.already.message" : "review.notYet.message", { name })}
          action={back}
        />
      </Container>
    );
  }

  function validate(): Errors {
    const errors: Errors = {};
    if (rating === 0) errors.rating = t("errors.RATING_REQUIRED");
    if (comment.trim().length > COMMENT_MAX) errors.comment = t("errors.TOO_LONG", { max: COMMENT_MAX });
    return errors;
  }

  const errors: Errors = submitted ? { ...serverErrors, ...validate() } : serverErrors;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validate()).length > 0) return;

    setSending(true);
    try {
      await createReview(id, { rating, comment: comment.trim() || null });
      toast(t("review.thanks", { name }), "success");
      navigate(`/bookings/${id}`, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && (error.code === "ALREADY_REVIEWED" || error.code === "NOT_COMPLETED")) {
        /* Reviewed in another tab meanwhile: read the booking again and
           show the calm message above. */
        setAttempt((n) => n + 1);
      } else if (error instanceof ApiError && error.code === "VALIDATION_FAILED") {
        const next: Errors = {};
        for (const detail of error.details) {
          if (detail.field === "rating" || detail.field === "comment") {
            next[detail.field] = t(`errors.${detail.code}`, { ...detail.params, defaultValue: t("errors.INVALID_FIELD") });
          }
        }
        setServerErrors(next);
      } else {
        toast(t("review.failed"), "error");
      }
      setSending(false);
    }
  }

  return (
    <Container className="py-10">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center gap-4">
          <Avatar name={name} src={booking.provider.avatarUrl} size="lg" />
          <div>
            <h1 dir="auto" className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {t("review.title", { name })}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {t("review.jobOn", { date: formatDate(booking.scheduledAt, i18n.language) })}
            </p>
          </div>
        </div>

        <form noValidate onSubmit={onSubmit} className="mt-8 space-y-6 rounded-card border border-line bg-surface p-6">
          <StarPicker
            label={t("review.rating")}
            value={rating}
            error={errors.rating}
            onChange={(next) => {
              setRating(next);
              setServerErrors((current) => ({ ...current, rating: undefined }));
            }}
          />

          <Textarea
            label={t("review.comment")}
            dir="auto"
            rows={5}
            maxLength={COMMENT_MAX}
            placeholder={t("review.commentPlaceholder", { name })}
            value={comment}
            error={errors.comment}
            hint={t("provider.bioHint", { count: comment.length, max: COMMENT_MAX })}
            onChange={(e) => {
              setComment(e.target.value);
              setServerErrors((current) => ({ ...current, comment: undefined }));
            }}
          />

          <p className="text-sm text-muted">{t("review.public", { name })}</p>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={sending}>
              {sending ? t("review.sending") : t("review.submit")}
            </Button>
            <Link to={`/bookings/${id}`} className={buttonClasses({ variant: "ghost" })}>
              {t("review.cancel")}
            </Link>
          </div>
        </form>
      </div>
    </Container>
  );
}
