/* Grey pulsing placeholder shown while data loads. It reserves the space the
   real content will take, so the page does not jump when the data arrives. */

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className = "h-4 w-full" }: SkeletonProps) {
  return <div aria-hidden="true" className={`animate-pulse rounded-field bg-sand ${className}`} />;
}
