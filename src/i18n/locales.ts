export const LOCALES = ['he', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'he';

export const direction = (locale: Locale) => (locale === 'he' ? 'rtl' : 'ltr');
