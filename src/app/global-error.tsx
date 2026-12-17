'use client';

import { NextIntlClientProvider } from 'next-intl';
import { ErrorScreen } from '@/components/error-screen';
import { direction } from '@/i18n/locales';
import { error as en } from '../../messages/en.json';
import { error as he } from '../../messages/he.json';
import { fonts } from './fonts';
import './globals.css';

// Replaces the root layout when it fails, usually because the database isn't running.
// Language and theme are saved there too. If a page was already on the screen, its <html> still has them.
// Otherwise it's the defaults: Hebrew and light. There's no document when Next.js prepares this page in the build.
const GlobalError = ({ retry }: { retry: () => void }) => {
  const shown = typeof document === 'undefined' ? null : document.documentElement;
  const locale = shown?.lang === 'en' ? 'en' : 'he';
  const theme = shown?.dataset.theme === 'dark' ? 'dark' : 'light';
  return (
    <html lang={locale} dir={direction(locale)} data-theme={theme} className={fonts}>
      <body className="font-sans antialiased">
        <NextIntlClientProvider locale={locale} messages={{ error: locale === 'en' ? en : he }}>
          <ErrorScreen retry={retry} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
};

export default GlobalError;
