export const LOCALES = ['he', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'he';

// Courses can be in any language, not only the interface languages.
const RTL_LANGUAGES = ['ar', 'fa', 'he', 'ur', 'yi'];
export const direction = (language: string) => (RTL_LANGUAGES.includes(language.split('-')[0]) ? 'rtl' : 'ltr');
