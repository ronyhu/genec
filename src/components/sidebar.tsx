import Link from 'next/link';
import { Logo } from './logo';
import { SettingsPopover } from './settings-popover';

// A side column on wide screens, a single row on small ones. Each area of the app fills it with its own navigation.
export const Sidebar = ({ children }: { children: React.ReactNode }) => {
  return (
    <header className="relative z-10 flex items-center gap-2 px-3 pt-2 lg:sticky lg:top-0 lg:h-dvh lg:w-(--sidebar) lg:shrink-0 lg:flex-col lg:items-stretch lg:gap-6 lg:px-3 lg:py-5">
      <Link href="/" className="self-center px-3 py-1 lg:self-start">
        <Logo className="h-6.5 w-auto" />
      </Link>
      {children}
      <SettingsPopover />
    </header>
  );
};
