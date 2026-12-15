import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PathIcon } from './icons';
import { Logo } from './logo';
import { NavLink } from './nav-link';
import { SettingsPopover } from './settings-popover';

// A side column on wide screens, a single row on small ones.
export async function Sidebar() {
  const t = await getTranslations();
  return (
    <header className="flex items-center gap-2 px-3 pt-2 lg:sticky lg:top-0 lg:h-dvh lg:w-56 lg:flex-col lg:items-stretch lg:gap-6 lg:px-3 lg:py-5">
      <Link href="/" className="self-center px-3 py-1 lg:self-start">
        <Logo className="h-6.5 w-auto" />
      </Link>
      <nav aria-label={t('nav.label')} className="flex flex-1 gap-1 lg:flex-col">
        <NavLink href="/">
          <PathIcon />
          {t('nav.courses')}
        </NavLink>
      </nav>
      <SettingsPopover />
    </header>
  );
}
