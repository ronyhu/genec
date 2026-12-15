// The Genec wordmark: "Generate Course". The coral n is the bridge between the two halves.
export const Logo = ({ className }: { className?: string }) => {
  return (
    <svg viewBox="1 8 211 60" role="img" aria-label="Genec" className={className} fill="none" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="currentColor">
        <circle cx="21" cy="29" r="15" />
        <path d="M36 29V48A15 15 0 0 1 10 58" />
        <path d="M51 29H81A15 15 0 1 0 75.64 40.49" />
        <path d="M137 29H167A15 15 0 1 0 161.64 40.49" />
        <path d="M205.64 17.51A15 15 0 1 0 205.64 40.49" />
      </g>
      <path d="M94 44V29A15 15 0 0 1 124 29V44" className="stroke-accent" />
    </svg>
  );
};
