// Decorative: the same numbers always appear as text next to it.
// `working` marks the part after the completed ones as being done now, without claiming how much of it is finished.
export const ProgressBar = ({ completed, total, working }: { completed: number; total: number; working?: boolean }) => (
  <div aria-hidden="true" className="flex h-1.5 overflow-hidden rounded-full bg-soft-strong">
    <div className="h-full rounded-full bg-accent" style={{ width: `${(completed / Math.max(total, 1)) * 100}%` }} />
    {working && <div className="h-full rounded-full bg-accent/50 motion-safe:animate-pulse" style={{ width: `${100 / Math.max(total, 1)}%` }} />}
  </div>
);
