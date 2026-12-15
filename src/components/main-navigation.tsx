import { getTranslations } from 'next-intl/server';
import { PathIcon } from './icons';
import { NavLink } from './nav-link';

export const MainNavigation = async () => {
  const t = await getTranslations('nav');
  return (
    <nav aria-label={t('label')} className="flex flex-1 gap-1 lg:flex-col">
      <NavLink href="/">
        <PathIcon />
        {t('courses')}
      </NavLink>
    </nav>
  );
};
