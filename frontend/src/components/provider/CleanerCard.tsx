import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Rating } from "../ui/Rating";

/* What a card needs from a cleaner. The search endpoint returns exactly this
   shape, so the card can be dropped straight onto a results page. */
export type CleanerSummary = {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  city: string;
  hourlyRate: number;
  ratingAvg: number;
  reviewCount: number;
  bio?: string | null;
  isAvailable: boolean;
};

type CleanerCardProps = {
  cleaner: CleanerSummary;
  onView?: (id: string) => void;
};

export function CleanerCard({ cleaner, onView }: CleanerCardProps) {
  const { fullName, avatarUrl, city, hourlyRate, ratingAvg, reviewCount, bio, isAvailable } =
    cleaner;

  return (
    <article className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <Avatar name={fullName} src={avatarUrl} size="lg" />

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-xl">{fullName}</h3>
          <p className="text-sm text-muted">{city}</p>
          <div className="mt-1">
            <Rating value={ratingAvg} count={reviewCount} size="sm" />
          </div>
        </div>
      </div>

      {bio && <p className="line-clamp-2 text-sm text-muted">{bio}</p>}

      <div className="mt-auto flex items-end justify-between gap-3">
        <p className="text-lg font-semibold">
          {hourlyRate} <span className="text-sm font-normal text-muted">MAD/h</span>
        </p>

        <Button size="sm" disabled={!isAvailable} onClick={() => onView?.(cleaner.id)}>
          {isAvailable ? "View profile" : "Unavailable"}
        </Button>
      </div>
    </article>
  );
}
