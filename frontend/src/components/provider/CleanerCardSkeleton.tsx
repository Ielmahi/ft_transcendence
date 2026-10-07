import { Skeleton } from "../ui/Skeleton";

/* The loading version of CleanerCard: same frame, same proportions, so the
   grid keeps its shape when the real cards replace it. */
export function CleanerCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <Skeleton className="h-20 w-full rounded-none" />
      <div className="space-y-3 px-5 pb-5">
        <div className="-mt-10 flex items-end justify-between">
          <Skeleton className="h-20 w-20 rounded-full ring-4 ring-surface" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <div className="flex items-end justify-between pt-2">
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
    </div>
  );
}
