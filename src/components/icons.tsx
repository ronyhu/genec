const shared = { 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', className: 'shrink-0' } as const;

export const SunIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" strokeWidth="1.8" {...shared}>
    <circle cx="9" cy="9" r="3.4" />
    <path d="M9 1.5v1.6M9 14.9v1.6M1.5 9h1.6M14.9 9h1.6M3.7 3.7l1.1 1.1M13.2 13.2l1.1 1.1M3.7 14.3l1.1-1.1M13.2 4.8l1.1-1.1" />
  </svg>
);

export const MoonIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" strokeWidth="1.8" {...shared}>
    <path d="M15 11.2A6.6 6.6 0 0 1 6.8 3a6.6 6.6 0 1 0 8.2 8.2z" />
  </svg>
);

export const PathIcon = () => (
  <svg width="20" height="20" viewBox="0 0 22 22" strokeWidth="2.2" {...shared}>
    <path d="M2 17C7 17 6 6 11 6s4 8 9 3" />
  </svg>
);

export const SettingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 22 22" strokeWidth="2.2" {...shared}>
    <path d="M3 7h8M17 7h2M3 15h2M11 15h8" />
    <circle cx="14" cy="7" r="2.6" />
    <circle cx="8" cy="15" r="2.6" />
  </svg>
);

// Points the way you read in English. Rotate it for other directions.
export const ChevronIcon = ({ className = '' }: { className?: string }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" strokeWidth="1.8" {...shared} className={`shrink-0 ${className}`}>
    <path d="M6 3.5 10.5 8 6 12.5" />
  </svg>
);

export const CheckIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" strokeWidth="2.2" {...shared}>
    <path d="M3.5 9.5l3.6 3.6L14.5 5.5" />
  </svg>
);

export const TrashIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" strokeWidth="1.8" {...shared}>
    <path d="M3 5h12M7 5V3h4v2M4.5 5l.7 10h7.6l.7-10" />
  </svg>
);

// Points up. Rotate it to point down.
export const ArrowIcon = ({ className = '' }: { className?: string }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" strokeWidth="1.8" {...shared} className={`shrink-0 ${className}`}>
    <path d="M9 14.5v-11M4.5 8 9 3.5 13.5 8" />
  </svg>
);

export const MoreIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" {...shared} fill="currentColor" stroke="none">
    <circle cx="3.5" cy="9" r="1.5" />
    <circle cx="9" cy="9" r="1.5" />
    <circle cx="14.5" cy="9" r="1.5" />
  </svg>
);

export const CrossIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" strokeWidth="2.2" {...shared}>
    <path d="M5 5l8 8M13 5l-8 8" />
  </svg>
);
