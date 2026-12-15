import { getTranslations } from 'next-intl/server';
import { setTheme } from '@/preferences/actions';
import { getPreferences } from '@/preferences';
import { MoonIcon, SunIcon } from './icons';
import { SegmentedSwitch } from './segmented-switch';

export const ThemeSwitch = async () => {
  const t = await getTranslations('settings');
  const { theme } = await getPreferences();
  return (
    <SegmentedSwitch
      label={t('theme')}
      selected={theme}
      action={setTheme}
      options={[
        { value: 'light', label: t('light'), icon: <SunIcon /> },
        { value: 'dark', label: t('dark'), icon: <MoonIcon /> },
      ]}
    />
  );
};
