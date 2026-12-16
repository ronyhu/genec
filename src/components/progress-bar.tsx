// Decorative: the same numbers always appear as text next to it.
export const ProgressBar = ({ completed, total }: { completed: number; total: number }) => (
  <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-soft-strong">
    <div className="h-full rounded-full bg-accent" style={{ width: `${(completed / Math.max(total, 1)) * 100}%` }} />
  </div>
);
