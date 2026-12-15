import { cookies } from 'next/headers';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locales';

export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);
export const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);

// Saved in cookies for now. They move to the users table once the database exists.
export const getPreferences = async (): Promise<{ locale: Locale; theme: Theme }> => {
  const store = await cookies();
  const locale = store.get('locale')?.value;
  const theme = store.get('theme')?.value;
  return { locale: isLocale(locale) ? locale : DEFAULT_LOCALE, theme: isTheme(theme) ? theme : 'light' };
};
