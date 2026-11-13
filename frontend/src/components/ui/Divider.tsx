export function Divider({ label, className = "" }: { label?: string; className?: string }) {
  if (!label) return <hr className={`border-line ${className}`} />;

  return (
    <div className={`flex items-center gap-3 text-sm text-muted ${className}`}>
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      {label}
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  );
}
