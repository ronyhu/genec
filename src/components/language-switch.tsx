import { getLocale, getTranslations } from 'next-intl/server';
import { setLocale } from '@/preferences/actions';
import { SegmentedSwitch } from './segmented-switch';

export const LanguageSwitch = async () => {
  const t = await getTranslations('settings');
  return (
    <SegmentedSwitch
      label={t('language')}
      selected={await getLocale()}
      action={setLocale}
      options={[
        { value: 'he', label: 'עברית', lang: 'he' },
        { value: 'en', label: 'English', lang: 'en' },
      ]}
    />
  );
};
