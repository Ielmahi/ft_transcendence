import { Skeleton } from "../ui/Skeleton";

/* The loading version of CleanerCard: same frame, same proportions, so the
   grid keeps its shape when the real cards replace it. */
export function CleanerCardSkeleton() {
  return (
    <div className="space-y-3 rounded-card border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <Skeleton className="h-12 w-12 rounded-full" />
        <div className="flex-1 space-y-2 pt-1">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-4 w-full" />
      <div className="flex items-center justify-between border-t border-line pt-4">
        <Skeleton className="h-6 w-16" />
        <Skeleton className="h-9 w-28" />
      </div>
    </div>
  );
}
