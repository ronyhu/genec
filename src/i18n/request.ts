import { getRequestConfig } from 'next-intl/server';
import { getPreferences } from '@/preferences';

// next-intl runs this for every request to find the language and its texts.
export default getRequestConfig(async () => {
  const { locale } = await getPreferences();
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
