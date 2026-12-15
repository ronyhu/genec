import { getTranslations } from 'next-intl/server';
import { SettingsIcon } from './icons';
import { LanguageSwitch } from './language-switch';
import { ThemeSwitch } from './theme-switch';

// Uses the browser's built-in popover: it closes with Escape or a click outside, without any JavaScript of ours.
export const SettingsPopover = async () => {
  const t = await getTranslations('settings');
  return (
    <>
      <button
        popoverTarget="settings"
        className="flex size-11 items-center justify-center gap-2.5 rounded-[10px] text-[15px] hover:bg-selected lg:h-10 lg:w-full lg:justify-start lg:px-3"
      >
        <SettingsIcon />
        <span className="sr-only lg:not-sr-only">{t('title')}</span>
      </button>
      <div
        id="settings"
        popover="auto"
        role="dialog"
        aria-label={t('title')}
        className="fixed inset-auto end-3 top-15 m-0 w-72 rounded-2xl border border-line bg-panel p-4 text-ink shadow-popover lg:start-[calc(var(--sidebar)-4px)] lg:end-auto lg:top-auto lg:bottom-5"
      >
        <div className="flex flex-col gap-4">
          <Setting title={t('language')}><LanguageSwitch /></Setting>
          <Setting title={t('theme')}><ThemeSwitch /></Setting>
        </div>
      </div>
    </>
  );
};

const Setting = ({ title, children }: { title: string; children: React.ReactNode }) => {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{title}</span>
      {children}
    </div>
  );
};
