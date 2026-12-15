import { RouteLines } from './route-lines';

// On wide screens the lines run behind the header and fade out before the text. On small ones they sit below it.
export const PageHeader = ({ label, title, description, compact, children }: {
  label?: React.ReactNode;
  title: string;
  description: React.ReactNode;
  compact?: boolean;
  children?: React.ReactNode;
}) => {
  return (
    <header className={`relative flex shrink-0 flex-col justify-center overflow-hidden border-b border-line ${compact ? 'lg:min-h-36' : 'lg:min-h-52'}`}>
      <div className="relative z-1 flex flex-col gap-2 px-4 pt-6 sm:px-6 lg:max-w-136 lg:px-8 lg:py-7">
        {label && <p className="text-[15px] text-muted">{label}</p>}
        <h1 className="font-heading text-[26px] leading-tight font-semibold text-balance sm:text-[32px]">{title}</h1>
        <p className="max-w-105 text-base leading-relaxed text-pretty text-muted">{description}</p>
        {children}
      </div>
      <RouteLines className="relative h-24 lg:absolute lg:inset-0 lg:h-auto lg:mask-[linear-gradient(to_right,transparent_500px,black_720px)]" />
    </header>
  );
};
