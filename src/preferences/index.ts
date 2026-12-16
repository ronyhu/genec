import { getCurrentUser } from '@/db/current-user';
import { LOCALES, type Locale } from '@/i18n/locales';

export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);
export const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);

export const getPreferences = async (): Promise<{ locale: Locale; theme: Theme }> => {
  const { locale, theme } = await getCurrentUser();
  return { locale, theme };
};
