import type messages from '../../messages/he.json';
import type { Locale } from './locales';

// Lets TypeScript catch text keys that don't exist.
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
